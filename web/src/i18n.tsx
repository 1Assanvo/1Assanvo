import React, { createContext, useContext, useEffect, useState } from 'react'

export type Lang = 'fr' | 'en'

const dict = {
  fr: {
    // Nav
    'nav.explore': 'Explorer',
    'nav.dashboard': 'Tableau de bord',
    'nav.create': 'Créer une publication',
    'nav.login': 'Connexion',
    'nav.signup': "S'inscrire",
    'nav.logout': 'Déconnexion',
    // Landing
    'landing.badge': "Pensé pour l'Afrique — en français & en anglais",
    'landing.title1': 'Votre savoir mérite',
    'landing.title2': 'sa propre publication.',
    'landing.subtitle':
      'Knowledge Explorer permet à chaque créateur de savoir de lancer sa publication, de rassembler sa communauté et de vivre de ses revenus. Articles, abonnements, mobile money : tout est là.',
    'landing.ctaExplore': 'Explorer les publications',
    'landing.ctaCreate': 'Créer ma publication',
    'landing.statPublications': 'publications',
    'landing.statPosts': 'articles publiés',
    'landing.statCreators': 'créateurs',
    'landing.statReaders': 'abonnements actifs',
    'landing.howTitle': 'Comment ça marche ?',
    'landing.how1Title': '1. Créez votre publication',
    'landing.how1Desc':
      'Un nom, une description, une langue. Votre publication est en ligne en deux minutes, avec sa page dédiée.',
    'landing.how2Title': '2. Publiez et fédérez',
    'landing.how2Desc':
      'Publiez des articles gratuits ou premium. Vos lecteurs commentent, échangent et forment votre communauté.',
    'landing.how3Title': '3. Gagnez des revenus',
    'landing.how3Desc':
      'Vos lecteurs s’abonnent en quelques secondes par Orange Money, MTN MoMo, Moov, Wave ou carte. Vous suivez tout en temps réel.',
    'landing.featured': 'Publications à la une',
    'landing.creatorBand': 'Prêt·e à partager votre savoir ?',
    'landing.creatorBandSub':
      'Rejoignez les créatrices et créateurs qui bâtissent déjà leur audience — et leurs revenus.',
    // Explore
    'explore.title': 'Explorer',
    'explore.subtitle': 'Découvrez les publications et les articles des créateurs de savoir.',
    'explore.search': 'Rechercher une publication…',
    'explore.all': 'Toutes langues',
    'explore.publications': 'Publications',
    'explore.latest': 'Derniers articles',
    'explore.noResults': 'Aucun résultat pour cette recherche.',
    'explore.noPosts': 'Aucun article pour le moment.',
    // Publication
    'pub.posts': 'Articles',
    'pub.about': 'À propos',
    'pub.subscribers': 'abonnés',
    'pub.by': 'par',
    'pub.free': 'Gratuit',
    'pub.monthly': 'Mensuel',
    'pub.yearly': 'Annuel',
    'pub.perMonth': '/ mois',
    'pub.perYear': '/ an',
    'pub.subscribe': "S'abonner",
    'pub.subscribed': 'Abonné·e',
    'pub.yourPub': 'Votre publication',
    'pub.manage': 'Gérer',
    'pub.support': 'Soutenez cette publication',
    'pub.supportDesc': 'Choisissez un plan pour accéder aux articles premium et soutenir le créateur.',
    // Subscribe modal
    'sub.chooseMethod': 'Moyen de paiement',
    'sub.phone': 'Numéro mobile money',
    'sub.pay': 'Payer',
    'sub.paying': 'Paiement en cours…',
    'sub.successTitle': 'Bienvenue dans la communauté !',
    'sub.successDesc': 'Votre abonnement est actif. Bonne lecture.',
    'sub.close': 'Fermer',
    'sub.freeJoin': 'Rejoindre gratuitement',
    'sub.freeDesc': 'Accédez aux articles gratuits et suivez la publication.',
    'sub.method.orange_money': 'Orange Money',
    'sub.method.mtn_momo': 'MTN MoMo',
    'sub.method.moov_money': 'Moov Money',
    'sub.method.wave': 'Wave',
    'sub.method.card': 'Carte bancaire',
    // Post
    'post.premium': 'Premium',
    'post.lockedTitle': 'Article réservé aux abonnés',
    'post.lockedDesc': 'Abonnez-vous à cette publication pour lire la suite et soutenir le créateur.',
    'post.lockedLogin': 'Vous êtes déjà abonné·e ? Connectez-vous.',
    'post.comments': 'Commentaires',
    'post.commentPlaceholder': 'Partagez votre point de vue…',
    'post.send': 'Envoyer',
    'post.loginToComment': 'Connectez-vous pour rejoindre la discussion.',
    'post.backToPub': 'Voir la publication',
    'post.by': 'par',
    'post.delete': 'Supprimer',
    // Auth
    'auth.loginTitle': 'Bon retour parmi nous',
    'auth.signupTitle': 'Créez votre compte',
    'auth.name': 'Nom complet',
    'auth.email': 'Adresse e-mail',
    'auth.password': 'Mot de passe (6 caractères min.)',
    'auth.submitLogin': 'Se connecter',
    'auth.submitSignup': 'Créer mon compte',
    'auth.noAccount': 'Pas encore de compte ?',
    'auth.haveAccount': 'Déjà un compte ?',
    'auth.demo': 'Compte démo : amina@demo.ke / demo1234',
    'auth.error401': 'E-mail ou mot de passe incorrect.',
    'auth.error409': 'Cet e-mail est déjà utilisé.',
    'auth.errorGeneric': 'Une erreur est survenue. Réessayez.',
    // Create publication
    'create.title': 'Créer votre publication',
    'create.subtitle': 'Donnez un nom et une voix à votre savoir.',
    'create.name': 'Nom de la publication',
    'create.desc': 'Description',
    'create.descPlaceholder': 'De quoi parle votre publication ? À qui s’adresse-t-elle ?',
    'create.lang': 'Langue principale',
    'create.tags': 'Mots-clés (séparés par des virgules)',
    'create.submit': 'Créer la publication',
    'create.required': 'Merci de remplir au moins le nom et la description.',
    // Dashboard
    'dash.title': 'Tableau de bord créateur',
    'dash.welcome': 'Bonjour',
    'dash.revenue': 'Revenus totaux',
    'dash.subscribers': 'Abonnés',
    'dash.posts': 'Articles',
    'dash.readers': 'Abonnements actifs',
    'dash.myPubs': 'Mes publications',
    'dash.noPub': 'Vous n’avez pas encore de publication.',
    'dash.createFirst': 'Créer ma première publication',
    'dash.newPost': 'Publier un article',
    'dash.postTitle': 'Titre',
    'dash.postExcerpt': 'Accroche (résumé affiché dans le fil)',
    'dash.postContent': 'Contenu de l’article',
    'dash.premiumLabel': 'Article premium (réservé aux abonnés)',
    'dash.publish': 'Publier',
    'dash.publishing': 'Publication…',
    'dash.published': 'Article publié ✓',
    'dash.payments': 'Derniers paiements reçus',
    'dash.reader': 'Lecteur·rice',
    'dash.amount': 'Montant',
    'dash.plan': 'Plan',
    'dash.noPayments': 'Aucun paiement pour le moment.',
    'dash.view': 'Voir',
    // Common
    'common.loading': 'Chargement…',
    'common.cancel': 'Annuler',
    'common.free': 'Gratuit',
    'footer.tagline': 'Chaque créateur de savoir mérite sa publication, sa communauté et ses revenus.',
    'footer.rights': 'Tous droits réservés.',
    'footer.made': 'Pensé pour l’Afrique 🌍',
  },
  en: {
    // Nav
    'nav.explore': 'Explore',
    'nav.dashboard': 'Dashboard',
    'nav.create': 'Start a publication',
    'nav.login': 'Log in',
    'nav.signup': 'Sign up',
    'nav.logout': 'Log out',
    // Landing
    'landing.badge': 'Built for Africa — in French & English',
    'landing.title1': 'Your knowledge deserves',
    'landing.title2': 'its own publication.',
    'landing.subtitle':
      'Knowledge Explorer lets every knowledge creator launch their publication, grow their community and earn from it. Articles, subscriptions, mobile money: everything is here.',
    'landing.ctaExplore': 'Explore publications',
    'landing.ctaCreate': 'Start my publication',
    'landing.statPublications': 'publications',
    'landing.statPosts': 'articles published',
    'landing.statCreators': 'creators',
    'landing.statReaders': 'active subscriptions',
    'landing.howTitle': 'How it works',
    'landing.how1Title': '1. Create your publication',
    'landing.how1Desc':
      'A name, a description, a language. Your publication is live in two minutes with its own page.',
    'landing.how2Title': '2. Publish and build',
    'landing.how2Desc':
      'Publish free or premium articles. Your readers comment, exchange ideas and become your community.',
    'landing.how3Title': '3. Earn income',
    'landing.how3Desc':
      'Readers subscribe in seconds with Orange Money, MTN MoMo, Moov, Wave or card. You track everything in real time.',
    'landing.featured': 'Featured publications',
    'landing.creatorBand': 'Ready to share your knowledge?',
    'landing.creatorBandSub':
      'Join the creators who are already building their audience — and their income.',
    // Explore
    'explore.title': 'Explore',
    'explore.subtitle': 'Discover publications and articles from knowledge creators.',
    'explore.search': 'Search publications…',
    'explore.all': 'All languages',
    'explore.publications': 'Publications',
    'explore.latest': 'Latest articles',
    'explore.noResults': 'No results for this search.',
    'explore.noPosts': 'No articles yet.',
    // Publication
    'pub.posts': 'Articles',
    'pub.about': 'About',
    'pub.subscribers': 'subscribers',
    'pub.by': 'by',
    'pub.free': 'Free',
    'pub.monthly': 'Monthly',
    'pub.yearly': 'Yearly',
    'pub.perMonth': '/ month',
    'pub.perYear': '/ year',
    'pub.subscribe': 'Subscribe',
    'pub.subscribed': 'Subscribed',
    'pub.yourPub': 'Your publication',
    'pub.manage': 'Manage',
    'pub.support': 'Support this publication',
    'pub.supportDesc': 'Pick a plan to unlock premium articles and support the creator.',
    // Subscribe modal
    'sub.chooseMethod': 'Payment method',
    'sub.phone': 'Mobile money number',
    'sub.pay': 'Pay',
    'sub.paying': 'Processing payment…',
    'sub.successTitle': 'Welcome to the community!',
    'sub.successDesc': 'Your subscription is active. Happy reading.',
    'sub.close': 'Close',
    'sub.freeJoin': 'Join for free',
    'sub.freeDesc': 'Access free articles and follow the publication.',
    'sub.method.orange_money': 'Orange Money',
    'sub.method.mtn_momo': 'MTN MoMo',
    'sub.method.moov_money': 'Moov Money',
    'sub.method.wave': 'Wave',
    'sub.method.card': 'Card',
    // Post
    'post.premium': 'Premium',
    'post.lockedTitle': 'Subscriber-only article',
    'post.lockedDesc': 'Subscribe to this publication to keep reading and support the creator.',
    'post.lockedLogin': 'Already subscribed? Log in.',
    'post.comments': 'Comments',
    'post.commentPlaceholder': 'Share your point of view…',
    'post.send': 'Send',
    'post.loginToComment': 'Log in to join the discussion.',
    'post.backToPub': 'View publication',
    'post.by': 'by',
    'post.delete': 'Delete',
    // Auth
    'auth.loginTitle': 'Welcome back',
    'auth.signupTitle': 'Create your account',
    'auth.name': 'Full name',
    'auth.email': 'Email address',
    'auth.password': 'Password (min. 6 characters)',
    'auth.submitLogin': 'Log in',
    'auth.submitSignup': 'Create my account',
    'auth.noAccount': "Don't have an account?",
    'auth.haveAccount': 'Already have an account?',
    'auth.demo': 'Demo account: amina@demo.ke / demo1234',
    'auth.error401': 'Invalid email or password.',
    'auth.error409': 'This email is already in use.',
    'auth.errorGeneric': 'Something went wrong. Please try again.',
    // Create publication
    'create.title': 'Create your publication',
    'create.subtitle': 'Give your knowledge a name and a voice.',
    'create.name': 'Publication name',
    'create.desc': 'Description',
    'create.descPlaceholder': 'What is your publication about? Who is it for?',
    'create.lang': 'Main language',
    'create.tags': 'Tags (comma separated)',
    'create.submit': 'Create publication',
    'create.required': 'Please fill in at least the name and the description.',
    // Dashboard
    'dash.title': 'Creator dashboard',
    'dash.welcome': 'Hello',
    'dash.revenue': 'Total revenue',
    'dash.subscribers': 'Subscribers',
    'dash.posts': 'Articles',
    'dash.readers': 'Active subscriptions',
    'dash.myPubs': 'My publications',
    'dash.noPub': 'You don’t have a publication yet.',
    'dash.createFirst': 'Create my first publication',
    'dash.newPost': 'Publish an article',
    'dash.postTitle': 'Title',
    'dash.postExcerpt': 'Hook (summary shown in feeds)',
    'dash.postContent': 'Article content',
    'dash.premiumLabel': 'Premium article (subscribers only)',
    'dash.publish': 'Publish',
    'dash.publishing': 'Publishing…',
    'dash.published': 'Article published ✓',
    'dash.payments': 'Latest payments received',
    'dash.reader': 'Reader',
    'dash.amount': 'Amount',
    'dash.plan': 'Plan',
    'dash.noPayments': 'No payments yet.',
    'dash.view': 'View',
    // Common
    'common.loading': 'Loading…',
    'common.cancel': 'Cancel',
    'common.free': 'Free',
    'footer.tagline': 'Every knowledge creator deserves their publication, their community and their income.',
    'footer.rights': 'All rights reserved.',
    'footer.made': 'Built for Africa 🌍',
  },
} as const

export type DictKey = keyof typeof dict['fr']

interface LangContextValue {
  lang: Lang
  setLang: (l: Lang) => void
  t: (key: DictKey) => string
}

const LangContext = createContext<LangContextValue>({
  lang: 'fr',
  setLang: () => {},
  t: (k) => k,
})

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem('ke_lang')
    return saved === 'en' ? 'en' : 'fr'
  })

  useEffect(() => {
    localStorage.setItem('ke_lang', lang)
    document.documentElement.lang = lang
  }, [lang])

  const t = (key: DictKey) => dict[lang][key] ?? key
  return (
    <LangContext.Provider value={{ lang, setLang: setLangState, t }}>
      {children}
    </LangContext.Provider>
  )
}

export function useLang() {
  return useContext(LangContext)
}

export function formatXOF(amount: number, lang: Lang): string {
  return `${amount.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')} FCFA`
}

export function formatDate(iso: string, lang: Lang): string {
  return new Date(iso).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}
