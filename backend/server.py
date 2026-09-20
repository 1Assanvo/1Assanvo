"""
Knowledge Explorer — API backend
================================
Plateforme où chaque créateur de savoir dispose de sa propre publication,
de sa communauté et de ses revenus.

Stack: FastAPI + SQLite (aucun service externe requis).
"""

from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, EmailStr
import os
import re
import sqlite3
import threading
import time
import uuid
import asyncio
import jwt
import bcrypt
from pathlib import Path
from datetime import datetime, timedelta, timezone
from typing import Optional, List

ROOT_DIR = Path(__file__).parent
DB_PATH = os.environ.get("KE_DB_PATH", str(ROOT_DIR / "knowledge_explorer.db"))
JWT_SECRET = os.environ.get("KE_JWT_SECRET", "knowledge-explorer-dev-secret-change-me")
JWT_ALGO = "HS256"
TOKEN_TTL_DAYS = 30

# ===================== PRICING (XOF) =====================

PLANS = {
    "free": {"price": 0, "label": {"fr": "Gratuit", "en": "Free"}},
    "monthly": {"price": 2000, "label": {"fr": "Mensuel", "en": "Monthly"}},
    "yearly": {"price": 20000, "label": {"fr": "Annuel", "en": "Yearly"}},
}

PAYMENT_METHODS = ["orange_money", "mtn_momo", "moov_money", "wave", "card"]

# ===================== DATABASE =====================

_write_lock = threading.Lock()

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    bio TEXT DEFAULT '',
    lang TEXT DEFAULT 'fr',
    avatar_color TEXT DEFAULT '#16a34a',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS publications (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    lang TEXT DEFAULT 'fr',
    tags TEXT DEFAULT '',
    cover_color TEXT DEFAULT '#166534',
    owner_id TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS posts (
    id TEXT PRIMARY KEY,
    publication_id TEXT NOT NULL REFERENCES publications(id),
    title TEXT NOT NULL,
    excerpt TEXT DEFAULT '',
    content TEXT NOT NULL,
    premium INTEGER DEFAULT 0,
    lang TEXT DEFAULT 'fr',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS subscriptions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    publication_id TEXT NOT NULL REFERENCES publications(id),
    plan TEXT NOT NULL,
    active INTEGER DEFAULT 1,
    started_at TEXT NOT NULL,
    expires_at TEXT,
    UNIQUE(user_id, publication_id)
);

CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    publication_id TEXT NOT NULL REFERENCES publications(id),
    subscription_id TEXT NOT NULL,
    plan TEXT NOT NULL,
    amount INTEGER NOT NULL,
    currency TEXT DEFAULT 'XOF',
    method TEXT NOT NULL,
    status TEXT DEFAULT 'completed',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL REFERENCES posts(id),
    user_id TEXT NOT NULL REFERENCES users(id),
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_posts_pub ON posts(publication_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_subs_pub ON subscriptions(publication_id);
CREATE INDEX IF NOT EXISTS idx_payments_pub ON payments(publication_id);
"""


def get_db() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def init_db():
    with _write_lock, get_db() as conn:
        conn.executescript(SCHEMA)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return uuid.uuid4().hex


# ===================== APP =====================

app = FastAPI(title="Knowledge Explorer API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

api_router = APIRouter(prefix="/api")


@app.on_event("startup")
async def startup():
    init_db()


# ===================== AUTH HELPERS =====================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode(), password_hash.encode())
    except ValueError:
        return False


def create_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=TOKEN_TTL_DAYS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)


def user_from_token(token: str) -> Optional[dict]:
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
    except jwt.PyJWTError:
        return None
    with get_db() as conn:
        row = conn.execute(
            "SELECT id, email, name, bio, lang, avatar_color, created_at FROM users WHERE id = ?",
            (payload.get("sub"),),
        ).fetchone()
    return dict(row) if row else None


def get_current_user_optional(authorization: Optional[str] = None) -> Optional[dict]:
    """Dependency: extract user from Authorization header if present."""
    from fastapi import Request
    return None


def get_request_user(request) -> Optional[dict]:
    auth = request.headers.get("authorization", "")
    if auth.lower().startswith("bearer "):
        return user_from_token(auth.split(" ", 1)[1].strip())
    return None


def require_user(request) -> dict:
    user = get_request_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")
    return user


# ===================== MODELS =====================

class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str = Field(min_length=2)
    lang: str = "fr"


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class PublicationIn(BaseModel):
    name: str = Field(min_length=3, max_length=80)
    description: str = ""
    lang: str = "fr"
    tags: List[str] = []
    slug: Optional[str] = None


class PostIn(BaseModel):
    publication_slug: str
    title: str = Field(min_length=3, max_length=160)
    excerpt: str = ""
    content: str = Field(min_length=10)
    premium: bool = False


class SubscribeIn(BaseModel):
    plan: str  # free | monthly | yearly
    method: Optional[str] = None
    phone: Optional[str] = None


class CommentIn(BaseModel):
    body: str = Field(min_length=1, max_length=2000)


class UpdateProfileIn(BaseModel):
    name: Optional[str] = None
    bio: Optional[str] = None


# ===================== SERIALIZATION HELPERS =====================

def public_user(row) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "bio": row["bio"] or "",
        "lang": row["lang"],
        "avatar_color": row["avatar_color"],
    }


def publication_with_stats(conn, row, viewer_id: Optional[str] = None) -> dict:
    pub = dict(row)
    pub_id = pub["id"]
    owner = conn.execute(
        "SELECT id, name, bio, lang, avatar_color FROM users WHERE id = ?",
        (pub["owner_id"],),
    ).fetchone()
    subs = conn.execute(
        "SELECT COUNT(*) AS c FROM subscriptions WHERE publication_id = ? AND active = 1",
        (pub_id,),
    ).fetchone()["c"]
    n_posts = conn.execute(
        "SELECT COUNT(*) AS c FROM posts WHERE publication_id = ?", (pub_id,)
    ).fetchone()["c"]
    revenue = conn.execute(
        "SELECT COALESCE(SUM(amount), 0) AS s FROM payments WHERE publication_id = ? AND status = 'completed'",
        (pub_id,),
    ).fetchone()["s"]

    out = {
        "id": pub_id,
        "slug": pub["slug"],
        "name": pub["name"],
        "description": pub["description"],
        "lang": pub["lang"],
        "tags": [t for t in (pub["tags"] or "").split(",") if t],
        "cover_color": pub["cover_color"],
        "created_at": pub["created_at"],
        "owner": dict(owner) if owner else None,
        "subscriber_count": subs,
        "post_count": n_posts,
        "revenue": revenue,
        "plans": PLANS,
    }
    if viewer_id:
        sub = conn.execute(
            "SELECT plan, expires_at FROM subscriptions WHERE publication_id = ? AND user_id = ? AND active = 1",
            (pub_id, viewer_id),
        ).fetchone()
        out["subscription"] = dict(sub) if sub else None
    else:
        out["subscription"] = None
    return out


def post_access(conn, post_row, viewer_id: Optional[str]) -> dict:
    """Return dict with 'access' (bool) and reason for a post + viewer."""
    if not post_row["premium"]:
        return {"access": True}
    pub = conn.execute(
        "SELECT owner_id FROM publications WHERE id = ?", (post_row["publication_id"],)
    ).fetchone()
    if viewer_id and pub and pub["owner_id"] == viewer_id:
        return {"access": True}
    if viewer_id:
        sub = conn.execute(
            "SELECT id FROM subscriptions WHERE publication_id = ? AND user_id = ? AND active = 1",
            (post_row["publication_id"], viewer_id),
        ).fetchone()
        if sub:
            return {"access": True}
    return {"access": False, "reason": "subscriber_only"}


def post_out(conn, row, viewer_id: Optional[str], include_content: bool = True) -> dict:
    post = dict(row)
    pub = conn.execute(
        "SELECT id, slug, name, cover_color, owner_id FROM publications WHERE id = ?",
        (post["publication_id"],),
    ).fetchone()
    access = post_access(conn, row, viewer_id)
    n_comments = conn.execute(
        "SELECT COUNT(*) AS c FROM comments WHERE post_id = ?", (post["id"],)
    ).fetchone()["c"]
    out = {
        "id": post["id"],
        "title": post["title"],
        "excerpt": post["excerpt"],
        "premium": bool(post["premium"]),
        "lang": post["lang"],
        "created_at": post["created_at"],
        "comment_count": n_comments,
        "publication": {
            "id": pub["id"],
            "slug": pub["slug"],
            "name": pub["name"],
            "cover_color": pub["cover_color"],
        } if pub else None,
        "accessible": access["access"],
    }
    if include_content and access["access"]:
        out["content"] = post["content"]
    elif include_content:
        out["content"] = None
        out["paywall_reason"] = access.get("reason")
    return out


# ===================== AUTH ROUTES =====================

@api_router.post("/auth/register")
async def register(body: RegisterIn):
    with get_db() as conn:
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (body.email,)).fetchone()
        if existing:
            raise HTTPException(status_code=409, detail="Email already registered")
        colors = ["#16a34a", "#0d9488", "#d97706", "#dc2626", "#7c3aed", "#0284c7", "#db2777"]
        user_id = new_id()
        with _write_lock:
            conn.execute(
                "INSERT INTO users (id, email, password_hash, name, lang, avatar_color, created_at) VALUES (?,?,?,?,?,?,?)",
                (user_id, body.email, hash_password(body.password), body.name,
                 body.lang if body.lang in ("fr", "en") else "fr",
                 colors[abs(hash(body.email)) % len(colors)], now_iso()),
            )
            conn.commit()
    return {"token": create_token(user_id), "user_id": user_id}


@api_router.post("/auth/login")
async def login(body: LoginIn):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (body.email,)).fetchone()
    if not row or not verify_password(body.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return {"token": create_token(row["id"]), "user_id": row["id"]}


@api_router.get("/auth/me")
async def me(request: __import__("fastapi").Request):
    user = require_user(request)
    with get_db() as conn:
        pubs = conn.execute(
            "SELECT * FROM publications WHERE owner_id = ? ORDER BY created_at DESC",
            (user["id"],),
        ).fetchall()
        user["publications"] = [
            {
                "id": p["id"],
                "slug": p["slug"],
                "name": p["name"],
                "lang": p["lang"],
                "subscriber_count": conn.execute(
                    "SELECT COUNT(*) c FROM subscriptions WHERE publication_id = ? AND active = 1",
                    (p["id"],),
                ).fetchone()["c"],
            }
            for p in pubs
        ]
    return user


@api_router.patch("/auth/me")
async def update_me(request: __import__("fastapi").Request, body: UpdateProfileIn):
    user = require_user(request)
    fields, values = [], []
    if body.name is not None:
        fields.append("name = ?"); values.append(body.name)
    if body.bio is not None:
        fields.append("bio = ?"); values.append(body.bio)
    if fields:
        values.append(user["id"])
        with _write_lock, get_db() as conn:
            conn.execute(f"UPDATE users SET {', '.join(fields)} WHERE id = ?", values)
            conn.commit()
    return user_from_token(create_token(user["id"])) or user


# ===================== PUBLICATIONS =====================

def slugify(text: str) -> str:
    slug = re.sub(r"[^\w\s-]", "", text.lower()).strip()
    return re.sub(r"[\s_-]+", "-", slug)[:60].strip("-") or new_id()[:8]


@api_router.get("/publications")
async def list_publications(
    request: __import__("fastapi").Request,
    q: Optional[str] = None,
    lang: Optional[str] = None,
):
    viewer = get_request_user(request)
    with get_db() as conn:
        query = "SELECT * FROM publications WHERE 1=1"
        params: list = []
        if q:
            query += " AND (name LIKE ? OR description LIKE ? OR tags LIKE ?)"
            like = f"%{q}%"
            params += [like, like, like]
        if lang in ("fr", "en"):
            query += " AND lang = ?"
            params.append(lang)
        query += " ORDER BY created_at DESC"
        rows = conn.execute(query, params).fetchall()
        return [publication_with_stats(conn, r, viewer["id"] if viewer else None) for r in rows]


@api_router.post("/publications", status_code=201)
async def create_publication(request: __import__("fastapi").Request, body: PublicationIn):
    user = require_user(request)
    slug = slugify(body.slug or body.name)
    cover_colors = ["#166534", "#155e75", "#7c2d12", "#4c1d95", "#831843", "#1e3a8a", "#3f6212"]
    with _write_lock, get_db() as conn:
        if conn.execute("SELECT id FROM publications WHERE slug = ?", (slug,)).fetchone():
            slug = f"{slug}-{new_id()[:5]}"
        pub_id = new_id()
        conn.execute(
            "INSERT INTO publications (id, slug, name, description, lang, tags, cover_color, owner_id, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
            (
                pub_id, slug, body.name, body.description,
                body.lang if body.lang in ("fr", "en") else "fr",
                ",".join(body.tags[:6]),
                cover_colors[abs(hash(slug)) % len(cover_colors)],
                user["id"], now_iso(),
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM publications WHERE id = ?", (pub_id,)).fetchone()
        return publication_with_stats(conn, row, user["id"])


@api_router.get("/publications/{slug}")
async def get_publication(request: __import__("fastapi").Request, slug: str, limit: int = 50):
    viewer = get_request_user(request)
    with get_db() as conn:
        row = conn.execute("SELECT * FROM publications WHERE slug = ?", (slug,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Publication not found")
        pub = publication_with_stats(conn, row, viewer["id"] if viewer else None)
        posts = conn.execute(
            "SELECT * FROM posts WHERE publication_id = ? ORDER BY created_at DESC LIMIT ?",
            (row["id"], limit),
        ).fetchall()
        pub["posts"] = [post_out(conn, p, viewer["id"] if viewer else None) for p in posts]
        return pub


# ===================== POSTS =====================

@api_router.get("/posts")
async def list_posts(
    request: __import__("fastapi").Request,
    publication_slug: Optional[str] = None,
    lang: Optional[str] = None,
    limit: int = 60,
):
    viewer = get_request_user(request)
    with get_db() as conn:
        query = (
            "SELECT posts.*, publications.slug AS pub_slug FROM posts "
            "JOIN publications ON publications.id = posts.publication_id WHERE 1=1"
        )
        params: list = []
        if publication_slug:
            query += " AND publications.slug = ?"
            params.append(publication_slug)
        if lang in ("fr", "en"):
            query += " AND posts.lang = ?"
            params.append(lang)
        query += " ORDER BY posts.created_at DESC LIMIT ?"
        params.append(limit)
        rows = conn.execute(query, params).fetchall()
        return [post_out(conn, r, viewer["id"] if viewer else None, include_content=False) for r in rows]


@api_router.post("/posts", status_code=201)
async def create_post(request: __import__("fastapi").Request, body: PostIn):
    user = require_user(request)
    with _write_lock, get_db() as conn:
        pub = conn.execute(
            "SELECT * FROM publications WHERE slug = ?", (body.publication_slug,)
        ).fetchone()
        if not pub:
            raise HTTPException(status_code=404, detail="Publication not found")
        if pub["owner_id"] != user["id"]:
            raise HTTPException(status_code=403, detail="Only the owner can publish")
        post_id = new_id()
        conn.execute(
            "INSERT INTO posts (id, publication_id, title, excerpt, content, premium, lang, created_at) VALUES (?,?,?,?,?,?,?,?)",
            (post_id, pub["id"], body.title, body.excerpt, body.content,
             1 if body.premium else 0, pub["lang"], now_iso()),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM posts WHERE id = ?", (post_id,)).fetchone()
        return post_out(conn, row, user["id"])


@api_router.get("/posts/{post_id}")
async def get_post(request: __import__("fastapi").Request, post_id: str):
    viewer = get_request_user(request)
    with get_db() as conn:
        row = conn.execute("SELECT * FROM posts WHERE id = ?", (post_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Post not found")
        out = post_out(conn, row, viewer["id"] if viewer else None)
        # include owner name
        pub = conn.execute(
            "SELECT owner_id FROM publications WHERE id = ?", (row["publication_id"],)
        ).fetchone()
        if pub:
            owner = conn.execute("SELECT id, name, avatar_color FROM users WHERE id = ?", (pub["owner_id"],)).fetchone()
            out["author"] = dict(owner) if owner else None
        return out


@api_router.delete("/posts/{post_id}")
async def delete_post(request: __import__("fastapi").Request, post_id: str):
    user = require_user(request)
    with _write_lock, get_db() as conn:
        row = conn.execute(
            "SELECT posts.id, publications.owner_id FROM posts JOIN publications ON publications.id = posts.publication_id WHERE posts.id = ?",
            (post_id,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Post not found")
        if row["owner_id"] != user["id"]:
            raise HTTPException(status_code=403, detail="Only the owner can delete")
        conn.execute("DELETE FROM comments WHERE post_id = ?", (post_id,))
        conn.execute("DELETE FROM posts WHERE id = ?", (post_id,))
        conn.commit()
    return {"deleted": post_id}


# ===================== SUBSCRIPTIONS & PAYMENTS =====================

@api_router.post("/publications/{slug}/subscribe")
async def subscribe(request: __import__("fastapi").Request, slug: str, body: SubscribeIn):
    user = require_user(request)
    if body.plan not in PLANS:
        raise HTTPException(status_code=400, detail="Unknown plan")

    with get_db() as conn:
        pub = conn.execute("SELECT * FROM publications WHERE slug = ?", (slug,)).fetchone()
    if not pub:
        raise HTTPException(status_code=404, detail="Publication not found")
    if pub["owner_id"] == user["id"]:
        raise HTTPException(status_code=400, detail="You own this publication")

    price = PLANS[body.plan]["price"]
    expires_at = None
    if body.plan == "monthly":
        expires_at = (datetime.now(timezone.utc) + timedelta(days=30)).isoformat()
    elif body.plan == "yearly":
        expires_at = (datetime.now(timezone.utc) + timedelta(days=365)).isoformat()

    if price > 0:
        if body.method not in PAYMENT_METHODS:
            raise HTTPException(status_code=400, detail="Invalid payment method")
        # Simulate mobile-money / card processing latency
        await asyncio.sleep(1.2)

    sub_id = new_id()
    with _write_lock, get_db() as conn:
        conn.execute(
            """INSERT INTO subscriptions (id, user_id, publication_id, plan, active, started_at, expires_at)
               VALUES (?,?,?,?,1,?,?)
               ON CONFLICT(user_id, publication_id) DO UPDATE SET
                 plan = excluded.plan, active = 1, started_at = excluded.started_at, expires_at = excluded.expires_at""",
            (sub_id, user["id"], pub["id"], body.plan, now_iso(), expires_at),
        )
        if price > 0:
            conn.execute(
                "INSERT INTO payments (id, user_id, publication_id, subscription_id, plan, amount, method, status, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
                (new_id(), user["id"], pub["id"], sub_id, body.plan, price, body.method, "completed", now_iso()),
            )
        conn.commit()
    return {
        "status": "subscribed",
        "plan": body.plan,
        "amount": price,
        "currency": "XOF",
        "expires_at": expires_at,
    }


@api_router.get("/subscriptions/me")
async def my_subscriptions(request: __import__("fastapi").Request):
    user = require_user(request)
    with get_db() as conn:
        rows = conn.execute(
            """SELECT subscriptions.*, publications.name, publications.slug, publications.cover_color
               FROM subscriptions JOIN publications ON publications.id = subscriptions.publication_id
               WHERE subscriptions.user_id = ? AND subscriptions.active = 1""",
            (user["id"],),
        ).fetchall()
        return [dict(r) for r in rows]


# ===================== COMMENTS =====================

@api_router.get("/posts/{post_id}/comments")
async def list_comments(post_id: str):
    with get_db() as conn:
        rows = conn.execute(
            """SELECT comments.id, comments.body, comments.created_at, users.name, users.avatar_color
               FROM comments JOIN users ON users.id = comments.user_id
               WHERE comments.post_id = ? ORDER BY comments.created_at ASC""",
            (post_id,),
        ).fetchall()
        return [dict(r) for r in rows]


@api_router.post("/posts/{post_id}/comments", status_code=201)
async def add_comment(request: __import__("fastapi").Request, post_id: str, body: CommentIn):
    user = require_user(request)
    with _write_lock, get_db() as conn:
        post = conn.execute("SELECT id FROM posts WHERE id = ?", (post_id,)).fetchone()
        if not post:
            raise HTTPException(status_code=404, detail="Post not found")
        comment_id = new_id()
        conn.execute(
            "INSERT INTO comments (id, post_id, user_id, body, created_at) VALUES (?,?,?,?,?)",
            (comment_id, post_id, user["id"], body.body.strip(), now_iso()),
        )
        conn.commit()
    return {"id": comment_id, "body": body.body.strip(), "name": user["name"], "avatar_color": user["avatar_color"]}


# ===================== CREATOR DASHBOARD =====================

@api_router.get("/dashboard")
async def dashboard(request: __import__("fastapi").Request):
    user = require_user(request)
    with get_db() as conn:
        pubs = conn.execute(
            "SELECT * FROM publications WHERE owner_id = ? ORDER BY created_at DESC", (user["id"],)
        ).fetchall()
        publications = []
        totals = {"subscribers": 0, "revenue": 0, "posts": 0, "readers": 0}
        for p in pubs:
            stats = publication_with_stats(conn, p, user["id"])
            totals["subscribers"] += stats["subscriber_count"]
            totals["revenue"] += stats["revenue"]
            totals["posts"] += stats["post_count"]
            publications.append(stats)

        readers = conn.execute(
            "SELECT COUNT(*) c FROM subscriptions WHERE active = 1 AND publication_id IN (SELECT id FROM publications WHERE owner_id = ?)",
            (user["id"],),
        ).fetchone()["c"]
        totals["readers"] = readers

        payments = conn.execute(
            """SELECT payments.amount, payments.plan, payments.method, payments.created_at,
                      publications.name AS publication_name, users.name AS reader_name
               FROM payments
               JOIN publications ON publications.id = payments.publication_id
               JOIN users ON users.id = payments.user_id
               WHERE publications.owner_id = ?
               ORDER BY payments.created_at DESC LIMIT 20""",
            (user["id"],),
        ).fetchall()

        recent_posts = conn.execute(
            """SELECT posts.* FROM posts
               JOIN publications ON publications.id = posts.publication_id
               WHERE publications.owner_id = ? ORDER BY posts.created_at DESC LIMIT 5""",
            (user["id"],),
        ).fetchall()

        return {
            "totals": totals,
            "publications": publications,
            "recent_payments": [dict(r) for r in payments],
            "recent_posts": [dict(r) for r in recent_posts],
        }


# ===================== SITE STATS =====================

@api_router.get("/stats")
async def site_stats():
    with get_db() as conn:
        def count(table):
            return conn.execute(f"SELECT COUNT(*) c FROM {table}").fetchone()["c"]
        return {
            "publications": count("publications"),
            "posts": count("posts"),
            "creators": conn.execute(
                "SELECT COUNT(DISTINCT owner_id) c FROM publications"
            ).fetchone()["c"],
            "readers": count("subscriptions"),
            "comments": count("comments"),
        }


@api_router.get("/health")
async def health():
    return {"status": "ok", "service": "knowledge-explorer", "time": now_iso()}


app.include_router(api_router)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("PORT", 8000)))
