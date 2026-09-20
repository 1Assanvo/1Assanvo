"""
Knowledge Explorer — seed demo data
Run:  python seed_demo_data.py  (wipes and rebuilds the demo database)
"""
import os
import sys
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from server import DB_PATH, SCHEMA, hash_password, PLANS  # noqa: E402


def new_id():
    return uuid.uuid4().hex


def days_ago(n: int, hour: int = 10) -> str:
    dt = datetime.now(timezone.utc) - timedelta(days=n)
    return dt.replace(hour=hour, minute=15).isoformat()


def main():
    if os.path.exists(DB_PATH):
        os.remove(DB_PATH)
    for suffix in ("-wal", "-shm"):
        p = DB_PATH + suffix
        if os.path.exists(p):
            os.remove(p)

    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.executescript(SCHEMA)

    # ---------------- USERS ----------------
    users = [
        # (email, name, bio, lang, color)
        ("amina@demo.ke", "Amina Diallo", "Ingénieure logicielle à Abidjan. Je partage des analyses sur la tech africaine, le code et l'entrepreneuriat numérique.", "fr", "#16a34a"),
        ("kouame@demo.ke", "Kouamé N'Guessan", "Agronome et entrepreneur agricole à Bouaké. Conseils pratiques pour une agriculture africaine rentable.", "fr", "#d97706"),
        ("fatou@demo.ke", "Fatou Sarr", "Historienne à Dakar. Je raconte l'Afrique à travers ses grandes figures, ses royaumes et ses mémoires.", "fr", "#7c3aed"),
        ("tunde@demo.ke", "Tunde Adeyemi", "Product builder in Lagos. I write about building startups and products for African markets.", "en", "#0284c7"),
        ("grace@demo.ke", "Grace Mwangi", "Public health specialist based in Nairobi. Evidence-based health knowledge for every African household.", "en", "#db2777"),
        ("mariam@demo.ke", "Mariam Traoré", "Lectrice curieuse, étudiante en économie à Bamako.", "fr", "#0d9488"),
        ("jean@demo.ke", "Jean-Baptiste Koffi", "Enseignant à Lomé, passionné d'histoire et de pédagogie.", "fr", "#dc2626"),
        ("ada@demo.ke", "Ada Obi", "Designer à Enugu. J'apprends chaque jour.", "en", "#4f46e5"),
    ]
    user_ids = {}
    for email, name, bio, lang, color in users:
        uid = new_id()
        user_ids[email] = uid
        conn.execute(
            "INSERT INTO users (id, email, password_hash, name, bio, lang, avatar_color, created_at) VALUES (?,?,?,?,?,?,?,?)",
            (uid, email, hash_password("demo1234"), name, bio, lang, color, days_ago(120)),
        )
    print(f"✓ {len(users)} users")

    # ---------------- PUBLICATIONS ----------------
    pubs = [
        # (slug, name, description, lang, tags, owner_email, color, days_ago)
        ("sahel-numerique", "Sahel Numérique",
         "Analyses et décryptages sur la tech en Afrique francophone : startups, code, écosystème, financement. Chaque semaine, des leçons concrètes pour bâtir le numérique africain.",
         "fr", "tech,startups,code", "amina@demo.ke", "#166534", 90),
        ("terres-d-afrique", "Terres d'Afrique",
         "Le guide pratique de l'agrobusiness africain : filières, rentabilité, techniques, marchés. De la parcelle au portefeuille.",
         "fr", "agriculture,business,agro", "kouame@demo.ke", "#7c2d12", 85),
        ("histoire-et-memoires", "Histoire & Mémoires",
         "L'histoire africaine racontée avec rigueur et passion : royaumes oubliés, grandes figures, patrimoines vivants.",
         "fr", "histoire,culture,patrimoine", "fatou@demo.ke", "#4c1d95", 80),
        ("the-lagos-builder", "The Lagos Builder",
         "Field notes on building products and startups for African markets: growth, payments, distribution, and lessons from the trenches.",
         "en", "startups,product,growth", "tunde@demo.ke", "#1e3a8a", 75),
        ("afya-yetu", "Afya Yetu — Our Health",
         "Clear, evidence-based health knowledge for African families: nutrition, prevention, maternal health, and myth-busting.",
         "en", "health,prevention,nutrition", "grace@demo.ke", "#831843", 70),
    ]
    pub_ids = {}
    for slug, name, desc, lang, tags, owner, color, age in pubs:
        pid = new_id()
        pub_ids[slug] = pid
        conn.execute(
            "INSERT INTO publications (id, slug, name, description, lang, tags, cover_color, owner_id, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
            (pid, slug, name, desc, lang, tags, color, user_ids[owner], days_ago(age)),
        )
    print(f"✓ {len(pubs)} publications")

    # ---------------- POSTS ----------------
    posts = [
        # (pub_slug, title, excerpt, content, premium, age_days)
        ("sahel-numerique",
         "Pourquoi l'Afrique francophone doit créer ses propres infrastructures cloud",
         "Trop de startups dépendent de serveurs étrangers. Voici ce que cela coûte vraiment — et comment changer la donne.",
         "L'écosystème tech africain explose : les levées de fonds se multiplient, les talents abondent. Pourtant, une dépendance invisible persiste : l'infrastructure. Plus de 90 % des startups francophones hébergent leurs données sur des clouds américains ou européens.\n\nCette dépendance a trois coûts : financier (facturation en devises, donc exposition au taux de change), juridique (les données des citoyens africains soumises à des lois étrangères) et stratégique (aucune souveraineté sur les couches critiques de l'économie numérique).\n\nLa bonne nouvelle ? Des data centers régionaux émergent à Abidjan, Dakar et Lagos. Des initiatives de cloud souverain se structurent. Le défi n'est plus technologique : il est économique. Il faut des clients anchor — États, banques, opérateurs télécoms — pour rentabiliser ces infrastructures.\n\nMa conviction : la prochaine décennie sera celle des infrastructures africaines. Ceux qui construisent aujourd'hui posséderont les fondations de demain.",
         False, 6),
        ("sahel-numerique",
         "Mobile Money : le guide complet pour intégrer les paiements dans votre app",
         "Orange Money, MTN MoMo, Wave, Moov… Panorama des API, des frais et des pièges à éviter, avec du code.",
         "Intégrer le mobile money dans une application africaine n'est pas un luxe, c'est une nécessité : plus de 60 % des paiements numériques en Afrique de l'Ouest passent par le mobile money.\n\n1. Choisir ses agrégateurs. Plutôt que d'intégrer chaque opérateur séparément, passez par un agrégateur (CinetPay, Pawa, FedaPay…). Un seul contrat, plusieurs moyens de paiement.\n\n2. Gérer les échecs proprement. Les timeouts sont fréquents : concevez des transactions idempotentes, avec un statut « en attente » et une vérification par webhook.\n\n3. Attention aux frais. Ils varient de 1 % à 3,5 % selon les opérateurs et les montants. Intégrez-les dans votre modèle économique dès le départ.\n\n4. Testez en conditions réelles. Les sandbox des opérateurs sont souvent incomplètes. Prévoyez une phase pilote avec de vrais utilisateurs.\n\nLe paiement n'est pas une feature parmi d'autres : c'est le socle de votre modèle économique.",
         True, 3),
        ("sahel-numerique",
         "Devenir développeur en Afrique sans diplôme : ma méthode en 5 étapes",
         "Pas d'école d'ingénieur ? Pas grave. Voici le chemin que je recommande, testé avec des dizaines de juniors.",
         "On me demande souvent : « Comment devenir développeur sans diplôme ? ». Voici la méthode que j'enseigne.\n\nÉtape 1 — Choisir UN langage et s'y tenir 6 mois. Python ou JavaScript, peu importe. La régularité bat le choix.\n\nÉtape 2 — Construire, pas seulement regarder. Un tutoriel regardé sans coder est du divertissement. Chaque concept appris = un mini-projet.\n\nÉtape 3 — Publier en public. GitHub, un blog, des posts LinkedIn. Votre portfolio, c'est votre diplôme.\n\nÉtape 4 — Rejoindre une communauté. Les communautés locales (GDG, clubs de code, Discord) accélèrent tout : entraide, opportunités, motivation.\n\nÉtape 5 — Chercher des missions avant des emplois. Freelance local, stages, contributions open source. Le premier contrat débloque tout le reste.\n\nLe talent africain n'a pas besoin de permission. Il a besoin de méthode.",
         False, 1),
        ("terres-d-afrique",
         "L'anacarde : combien gagne vraiment un producteur en Côte d'Ivoire ?",
         "Prix bord champ, transformation, export : les vrais chiffres de la filière anacarde, sans langue de bois.",
         "La Côte d'Ivoire est le premier producteur mondial de noix de cajou. Mais combien reste-t-il dans la poche du producteur ?\n\nEn 2025, le prix bord champ officiel oscillait autour de 300 à 550 FCFA/kg selon les zones et la période. Sur une exploitation d'un hectare bien entretenue, comptez 800 à 1 200 kg de noix brutes, soit un revenu brut de 300 000 à 650 000 FCFA par hectare.\n\nLe vrai levier, c'est la transformation. Une fois décortichée et pelée, l'amande se vend 3 à 4 fois plus cher. Mais la transformation exige capital, main-d'œuvre formée et débouchés.\n\nMon conseil : commencez par la qualité. Un taux de récupération (KOR) élevé change tout à la négociation. Formez-vous à la récolte au bon moment et au séchage correct : c'est 20 % de revenu en plus sans un franc d'investissement.",
         True, 8),
        ("terres-d-afrique",
         "Le maraîchage urbain : rentabiliser 500 m² en pleine ville",
         "Tomates, piments, feuilles : la méthode complète pour un potager urbain rentable à Abidjan ou Dakar.",
         "Le maraîchage urbain est l'une des activités agricoles les plus rentables au mètre carré. Démonstration.\n\nSur 500 m², vous pouvez installer une dizaine de planches de cultures échelonnées. En choisissant des spéculations à cycle court (laitue 45 jours, oignon feuille 60 jours, piment 90 jours), vous réalisez 3 à 4 rotations par an.\n\nCharges principales : eau, semences améliorées, engrais organique, petit matériel. Comptez 150 000 à 250 000 FCFA d'installation.\n\nRevenus : un hectare de laitue bien conduit rapporte plus de 2 millions FCFA ; ramené à 500 m² et plusieurs rotations, un maraîcher urbain sérieux dégage 100 000 à 200 000 FCFA de marge par mois.\n\nLes clés : l'irrigation goutte-à-goutte (l'eau est votre premier poste de coût), la vente directe aux restaurants et ménages du quartier, et la régularité de l'approvisionnement.",
         False, 5),
        ("terres-d-afrique",
         "Élevage de poulets de chair : le business plan réaliste",
         "Coût du poussin, aliment, pertes, prix de vente : tous les chiffres pour éviter les mauvaises surprises.",
         "Beaucoup se lancent dans le poulet de chair avec des chiffres fantaisistes. Voici un business plan réaliste pour un lot de 500 sujets.\n\nCharges : poussins (500 × 450 FCFA) = 225 000 FCFA ; aliment (environ 4 kg/sujet jusqu'à la vente, soit 2 tonnes à 425 FCFA/kg) ≈ 850 000 FCFA ; vaccins, vitamines, litière ≈ 75 000 FCFA ; main-d'œuvre et charges diverses ≈ 100 000 FCFA. Total ≈ 1 250 000 FCFA.\n\nRevenus : avec un taux de mortalité maîtrisé à 5 %, vous vendez 475 poulets de 1,8 à 2 kg. À 3 500 FCFA l'unité, chiffre d'affaires ≈ 1 660 000 FCFA. Marge brute ≈ 410 000 FCFA par lot de 45 jours.\n\nAttention : l'aliment représente 70 % du coût. Négociez-le en gros, ou produisez-le vous-même à terme. Et surtout, sécurisez vos débouchés AVANT de lancer le lot.",
         False, 2),
        ("histoire-et-memoires",
         "L'Empire du Mali : quand Mansa Moussa éclipsait le monde",
         "Au XIVe siècle, l'homme le plus riche de l'histoire traversait le Sahara. Récit d'une puissance africaine méconnue.",
         "En 1324, Mansa Moussa, empereur du Mali, entreprend son pèlerinage à La Mecque. Son cortège est inimaginable : des dizaines de milliers d'hommes, des centaines de chameaux chargés d'or.\n\nAu Caire, il distribue tant d'or que le cours du métal précieux s'effondre pendant plus d'une décennie. Les chroniqueurs arabes n'en reviennent pas : ils décrivent un empire vaste comme l'Europe occidentale, administré, sécurisé, où circulent les marchandises et les idées.\n\nTombouctou, joyau de l'empire, abrite alors l'une des plus grandes universités du monde : Sankoré, où des milliers d'étudiants se forment au droit, à l'astronomie, aux mathématiques.\n\nL'Empire du Mali nous rappelle une vérité simple : l'Afrique n'est pas entrée dans l'histoire, elle n'en est jamais sortie. Connaître cette histoire, c'est se donner les moyens de bâtir l'avenir.",
         False, 9),
        ("histoire-et-memoires",
         "Les reines guerrières d'Afrique : au-delà des clichés",
         "Nzinga, Yaa Asantewaa, Abla Pokou : ce que les sources disent vraiment de ces figures extraordinaires.",
         "L'histoire africaine compte des dizaines de souveraines et de cheffes de guerre dont la mémoire traverse les siècles.\n\nNzinga Mbandi, reine du Ndongo et du Matamba (actuel Angola), tint tête aux Portugais pendant près de quarante ans au XVIIe siècle, alternant diplomatie fine et guérilla redoutable.\n\nYaa Asantewaa, reine-mère des Ashanti (Ghana actuel), prit la tête d'une guerre de résistance contre les Britanniques en 1900, à plus de soixante ans, après que les hommes eurent hésité à se battre.\n\nCes récits existent dans les archives portugaises, britanniques, néerlandaises, mais aussi dans les traditions orales conservées par les généalogistes. Croiser ces sources est le travail de l'historien : ni légende dorée, ni négation.\n\nDans un prochain article, nous explorerons les institutions politiques féminines : les reines-mères, leur pouvoir réel, leurs contre-pouvoirs.",
         True, 4),
        ("the-lagos-builder",
         "What I learned shipping my first product to 10,000 Nigerian users",
         "Distribution, trust, and data costs: the three things nobody tells you about building for this market.",
         "Eighteen months ago we shipped our first product. Today it has 10,000 active users across Nigeria. Here is what the journey actually taught me.\n\nLesson 1: Distribution is everything. App stores are not a distribution channel in Africa. Our growth came from WhatsApp communities, campus ambassadors, and one viral referral loop. Paid acquisition barely moved the needle until month 12.\n\nLesson 2: Trust is your real product. Users had been burned by failed apps and scams. We invested in visible reliability: instant support replies, a public changelog, and partnerships with recognized community leaders.\n\nLesson 3: Design for constraints. Our users' phones are older, their data is expensive, their networks are unstable. A 2MB app outperformed our 40MB prototype by every metric that mattered.\n\nThe opportunity in African tech is real — but it rewards humility, patience, and deep respect for the user's reality.",
         False, 7),
        ("the-lagos-builder",
         "Pricing in Africa: the psychology of ₦500",
         "Why western pricing playbooks fail here, and the subscription model that actually converts.",
         "Most pricing advice assumes a credit card in every pocket. In Nigeria, that assumption collapses.\n\nFirst principle: price against the informal alternative, not against Silicon Valley benchmarks. If your users currently solve the problem with a ₦200 street solution, your premium must be obvious.\n\nSecond principle: anchor low, expand later. Our best converting plan is ₦500/month — less than a bottle of water per day. Churn is low because the commitment feels trivial.\n\nThird principle: make paying effortless. Card payments fail. Bank transfers with reference codes work. USSD still works. Mobile money works. Meet users where they already pay.\n\nFinally: annual plans need social proof. When we showed '2,300 people chose annual', conversions doubled. In a low-trust market, the crowd is your best salesperson.",
         True, 2),
        ("afya-yetu",
         "The complete guide to childhood nutrition on a budget",
         "Feeding children well does not require expensive imports. Local foods hold the answers.",
         "Every parent wants to feed their children well. The good news: nutritious food does not have to be imported or expensive.\n\nProtein: beans, lentils, eggs, and small fish like omena provide excellent protein at a fraction of the cost of beef. Combining beans with maize or rice creates a complete protein profile.\n\nVitamins: dark green leaves — sukuma wiki, spinach, amaranth — are packed with iron and vitamin A. Orange-fleshed sweet potato is one of the best sources of vitamin A available anywhere.\n\nHealthy fats: avocado, groundnuts, and sesame support brain development in young children.\n\nThree rules of thumb: every plate should combine a staple, a protein, and a colorful vegetable. Add fruit when in season. And water, not soda, with every meal.\n\nGood nutrition is not a luxury. It is a skill — and skills can be learned.",
         False, 6),
        ("afya-yetu",
         "Malaria myths that keep people sick — and what the science says",
         "Mosquitoes are not attracted by witchcraft. We debunk seven dangerous myths with evidence.",
         "Malaria kills more than half a million people every year, most of them African children under five. Misinformation makes it worse.\n\nMyth 1: Malaria comes from too much sun or bad food. False — it is caused by a parasite transmitted by Anopheles mosquitoes, and only that.\n\nMyth 2: Once you have had malaria, you are immune. False — infection gives only partial, temporary protection.\n\nMyth 3: Mosquito nets only matter for babies. False — nets protect everyone, and community-wide net use reduces transmission for all.\n\nMyth 4: Herbal concoctions cure malaria. Some plants show laboratory activity, but none replace artemisinin-based combination therapy, which is effective, affordable, and widely available.\n\nWhat works: sleep under a treated net, clear standing water near your home, seek testing at the first fever, and complete the full treatment course if positive.",
         True, 3),
        ("afya-yetu",
         "How I built a community health program that reached 5,000 households",
         "Field notes from Kisumu: partnerships, trust, and why door-to-door still beats digital-first in public health.",
         "Two years ago we set out to improve maternal health outcomes in Kisumu County. Here is the playbook.\n\nWe started with community health volunteers — local women, trained and paid, visiting households door to door. No app could replace that knock on the door.\n\nWe measured everything: antenatal visit rates, facility deliveries, immunization completion. Data made funders listen and partners accountable.\n\nWe partnered with local radio for reach and with churches and mosques for trust. Health messages delivered by trusted voices travel further than any poster.\n\nThe results: facility deliveries rose from 61% to 84% across our catchment. Every one of those points is a mother who survived.\n\nPublic health is logistics, trust, and stubbornness — in that order.",
         False, 1),
    ]
    post_ids = {}
    for slug, title, excerpt, content, premium, age in posts:
        pid = new_id()
        post_ids[(slug, title)] = pid
        conn.execute(
            "INSERT INTO posts (id, publication_id, title, excerpt, content, premium, lang, created_at) VALUES (?,?,?,?,?,?,?,?)",
            (pid, pub_ids[slug], title, excerpt, content, 1 if premium else 0,
             {"sahel-numerique": "fr", "terres-d-afrique": "fr", "histoire-et-memoires": "fr",
              "the-lagos-builder": "en", "afya-yetu": "en"}[slug],
             days_ago(age)),
        )
    print(f"✓ {len(posts)} posts")

    # ---------------- SUBSCRIPTIONS + PAYMENTS ----------------
    def subscribe(user_email, slug, plan, method, phone, age):
        pid = pub_ids[slug]
        uid = user_ids[user_email]
        sub_id = new_id()
        started = days_ago(age)
        expires = None
        if plan == "monthly":
            expires = (datetime.fromisoformat(started) + timedelta(days=30)).isoformat()
        elif plan == "yearly":
            expires = (datetime.fromisoformat(started) + timedelta(days=365)).isoformat()
        conn.execute(
            "INSERT INTO subscriptions (id, user_id, publication_id, plan, active, started_at, expires_at) VALUES (?,?,?,? ,1,?,?)",
            (sub_id, uid, pid, plan, started, expires),
        )
        if PLANS[plan]["price"] > 0:
            conn.execute(
                "INSERT INTO payments (id, user_id, publication_id, subscription_id, plan, amount, method, status, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
                (new_id(), uid, pid, sub_id, plan, PLANS[plan]["price"], method, "completed", started),
            )

    # Amina's publication earns revenue from several readers
    subscribe("mariam@demo.ke", "sahel-numerique", "monthly", "orange_money", "+2250700000001", 25)
    subscribe("jean@demo.ke", "sahel-numerique", "yearly", "wave", None, 20)
    subscribe("ada@demo.ke", "sahel-numerique", "monthly", "mtn_momo", "+233240000002", 10)
    subscribe("tunde@demo.ke", "sahel-numerique", "free", None, None, 15)
    # Other publications
    subscribe("mariam@demo.ke", "terres-d-afrique", "monthly", "orange_money", "+2250700000001", 12)
    subscribe("jean@demo.ke", "histoire-et-memoires", "yearly", "moov_money", "+22890000003", 30)
    subscribe("amina@demo.ke", "the-lagos-builder", "free", None, None, 18)
    subscribe("grace@demo.ke", "the-lagos-builder", "monthly", "mtn_momo", "+2348000000004", 8)
    subscribe("fatou@demo.ke", "afya-yetu", "free", None, None, 9)
    subscribe("kouame@demo.ke", "afya-yetu", "monthly", "card", None, 5)
    print("✓ subscriptions + payments")

    # ---------------- COMMENTS ----------------
    comments = [
        ("sahel-numerique", "Pourquoi l'Afrique francophone doit créer ses propres infrastructures cloud",
         "mariam@demo.ke", "Article très juste. À Bamako, plusieurs startups paient leurs serveurs en dollars via des cartes prépayées… c'est intenable."),
        ("sahel-numerique", "Pourquoi l'Afrique francophone doit créer ses propres infrastructures cloud",
         "tunde@demo.ke", "We see the same in Lagos. Sovereign infrastructure is the next big investment wave, no doubt."),
        ("sahel-numerique", "Devenir développeur en Afrique sans diplôme : ma méthode en 5 étapes",
         "jean@demo.ke", "Je vais partager cette méthode à mes élèves. L'étape 3 (publier en public) est sous-estimée."),
        ("sahel-numerique", "Devenir développeur en Afrique sans diplôme : ma méthode en 5 étapes",
         "ada@demo.ke", "Merci Amina ! J'ai commencé avec l'étape 2, ça change tout de coder chaque jour."),
        ("terres-d-afrique", "Élevage de poulets de chair : le business plan réaliste",
         "mariam@demo.ke", "Enfin des chiffres honnêtes. La plupart des formations en ligne cachent le coût réel de l'aliment."),
        ("terres-d-afrique", "Le maraîchage urbain : rentabiliser 500 m² en pleine ville",
         "amina@demo.ke", "Très inspirant. La vente directe aux restaurants du quartier, c'est exactement le bon modèle."),
        ("histoire-et-memoires", "L'Empire du Mali : quand Mansa Moussa éclipsait le monde",
         "jean@demo.ke", "Sankoré mériterait un article entier. Merci de réhabiliter cette histoire avec des sources."),
        ("histoire-et-memoires", "L'Empire du Mali : quand Mansa Moussa éclipsait le monde",
         "fatou@demo.ke", "Merci à tous ! L'article sur Sankoré arrive dans deux semaines."),
        ("the-lagos-builder", "What I learned shipping my first product to 10,000 Nigerian users",
         "ada@demo.ke", "The 2MB app lesson hit hard. We cut our bundle by 80% and retention jumped."),
        ("the-lagos-builder", "Pricing in Africa: the psychology of ₦500",
         "amina@demo.ke", "Anchor low, expand later — this should be printed on every founder's wall."),
        ("afya-yetu", "The complete guide to childhood nutrition on a budget",
         "fatou@demo.ke", "Sharing this with my sister who just had her second child. Practical and respectful."),
        ("afya-yetu", "How I built a community health program that reached 5,000 households",
         "tunde@demo.ke", "Public health is logistics, trust and stubbornness. Best line I've read this month."),
    ]
    n = 0
    for slug, title, author, body in comments:
        conn.execute(
            "INSERT INTO comments (id, post_id, user_id, body, created_at) VALUES (?,?,?,?,?)",
            (new_id(), post_ids[(slug, title)], user_ids[author], body, days_ago(1 + n % 5, 14)),
        )
        n += 1
    print(f"✓ {n} comments")

    conn.commit()
    conn.close()
    print(f"\n✅ Demo database ready at {DB_PATH}")
    print("   Demo login (creator with revenue): amina@demo.ke / demo1234")
    print("   Demo login (reader):               mariam@demo.ke / demo1234")


if __name__ == "__main__":
    main()
