import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  Lock,
  LogOut,
  PlayCircle,
  Plus,
  Trash2,
  X,
  Youtube,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { LangCode, MediaLinkItem } from '../types';
import { extractYouTubeVideoId, sanitizeHttpUrl } from '../utils/catalog';

interface MediaHubSectionProps {
  user: User | null;
  authReady: boolean;
  lang: LangCode;
  onSignInWithGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onToast: (msg: string) => void;
}

const CURATED_MEDIA: MediaLinkItem[] = [
  {
    id: 'yt_monstera',
    type: 'youtube',
    title: 'Monstera Deliciosa parvarishi va ko‘paytirish',
    url: 'https://www.youtube.com/watch?v=2t5j6u1B4qM',
    description: 'Xonaki Monstera barglarini yiriklashtirish va to‘g‘ri sug‘orish sirlari.',
    curated: true,
  },
  {
    id: 'yt_zamiokulkas',
    type: 'youtube',
    title: 'Zamiokulkas (Dollar daraxti) parvarishi',
    url: 'https://www.youtube.com/watch?v=7f7J6V2uY7g',
    description: 'Kam yorug‘likda o‘suvchi eng chidamli xonaki o‘simlik haqida video qo‘llanma.',
    curated: true,
  },
  {
    id: 'yt_repot',
    type: 'youtube',
    title: 'Gullar uchun to‘g‘ri tuvak va grunt tanlash',
    url: 'https://www.youtube.com/watch?v=W_v8-12p4nM',
    description: 'Drenaj qatlami va ildiz chirishini oldini olish bo‘yicha amaliy dars.',
    curated: true,
  },
  {
    id: 'web_plants_wiki',
    type: 'website',
    title: 'Xonaki o‘simliklar ensiklopediyasi',
    url: 'https://en.wikipedia.org/wiki/Houseplant',
    description: 'Xonaki gullar turlari, kelib chiqishi va parvarish asoslari.',
    curated: true,
  },
  {
    id: 'web_rhs',
    type: 'website',
    title: 'Royal Horticultural Society — O‘simliklar bazasi',
    url: 'https://www.rhs.org.uk/plants',
    description: 'Minglab o‘simliklar uchun yorug‘lik, tuproq va harorat ma’lumotnomasi.',
    curated: true,
  },
  {
    id: 'web_youtube_home',
    type: 'website',
    title: 'YouTube — Xonaki gullar videolari',
    url: 'https://www.youtube.com/results?search_query=xonaki+gullar+parvarishi',
    description: 'YouTube platformasida o‘zbek va jahon bog‘bonlarining yangi videolari.',
    curated: true,
  },
];

export function MediaHubSection({
  user,
  authReady,
  onSignInWithGoogle,
  onSignOut,
  onToast,
}: MediaHubSectionProps) {
  const [userLinks, setUserLinks] = useState<MediaLinkItem[]>([]);
  const [activeVideo, setActiveVideo] = useState<MediaLinkItem | null>(null);
  const [activeSite, setActiveSite] = useState<MediaLinkItem | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [newType, setNewType] = useState<'youtube' | 'website'>('youtube');
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [savingLink, setSavingLink] = useState(false);
  const [formError, setFormError] = useState('');

  const isVerified = Boolean(user && user.emailVerified);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setUserLinks([]);
      return;
    }

    const colPath = `users/${user.uid}/mediaLinks`;
    const q = query(collection(db, colPath), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items: MediaLinkItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId || user.uid),
            type: data.type === 'youtube' ? 'youtube' : 'website',
            title: String(data.title || ''),
            url: String(data.url || ''),
            description: String(data.description || ''),
            curated: false,
          };
        });
        setUserLinks(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, colPath);
      }
    );

    return () => unsub();
  }, [authReady, user]);

  const handleLogin = async () => {
    setSigningIn(true);
    try {
      await onSignInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  const handleAddLink = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!user || !user.emailVerified) return;

    const cleanTitle = newTitle.trim().slice(0, 120);
    const safeUrl = sanitizeHttpUrl(newUrl);
    const cleanDesc = newDesc.trim().slice(0, 280);

    if (cleanTitle.length < 2) {
      setFormError('Iltimos, sarlavha kiriting.');
      return;
    }
    if (!safeUrl || safeUrl.length < 10 || safeUrl.length > 500) {
      setFormError('Iltimos, to‘g‘ri http:// yoki https:// havola kiriting.');
      return;
    }

    const detectedYtId = extractYouTubeVideoId(safeUrl);
    const resolvedType: 'youtube' | 'website' =
      newType === 'youtube' || detectedYtId ? 'youtube' : 'website';

    if (resolvedType === 'youtube' && !detectedYtId) {
      setFormError('YouTube video havolasi noto‘g‘ri (masalan: https://youtu.be/...).');
      return;
    }

    setSavingLink(true);
    const linkId = `lnk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const docPath = `users/${user.uid}/mediaLinks/${linkId}`;
    try {
      await setDoc(doc(db, 'users', user.uid, 'mediaLinks', linkId), {
        id: linkId,
        ownerId: user.uid,
        type: resolvedType,
        title: cleanTitle,
        url: safeUrl,
        description: cleanDesc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewTitle('');
      setNewUrl('');
      setNewDesc('');
      onToast('Havola saqlandi');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, docPath);
    } finally {
      setSavingLink(false);
    }
  };

  const handleDeleteLink = async (linkId: string) => {
    if (!user) return;
    const docPath = `users/${user.uid}/mediaLinks/${linkId}`;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'mediaLinks', linkId));
      onToast('Havola o‘chirildi');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  if (!isVerified) {
    return (
      <section className="surface-card border rounded-3xl p-6 sm:p-8 text-center max-w-xl mx-auto my-4">
        <div className="w-14 h-14 rounded-2xl accent-soft-bg accent-text flex items-center justify-center mx-auto mb-4">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="text-lg sm:text-xl font-bold text-main mb-2">
          YouTube va Saytlar bo‘limini ochish
        </h2>
        <p className="text-xs sm:text-sm text-sub leading-relaxed max-w-md mx-auto mb-5">
          Videolarni tomosha qilish, foydali saytlarga kirish va shaxsiy havolalaringizni saqlash
          uchun elektron pochtangizni Google (Gmail) orqali tasdiqlang.
        </p>

        <button
          type="button"
          onClick={handleLogin}
          disabled={signingIn || !authReady}
          className="glow-btn inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-2xl accent-fill text-white text-sm font-bold shadow-md disabled:opacity-60"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{signingIn ? 'Tekshirilmoqda...' : 'Google (Gmail) orqali tasdiqlash'}</span>
        </button>

        <div className="mt-5 pt-4 border-t border-app-soft flex items-center justify-center gap-4 text-[11px] text-muted-app">
          <span className="flex items-center gap-1">
            <Youtube className="w-3.5 h-3.5" /> YouTube videolar
          </span>
          <span>·</span>
          <span className="flex items-center gap-1">
            <Globe className="w-3.5 h-3.5" /> Foydali saytlar
          </span>
        </div>
      </section>
    );
  }

  const allVideos = [
    ...userLinks.filter((l) => l.type === 'youtube'),
    ...CURATED_MEDIA.filter((l) => l.type === 'youtube'),
  ];
  const allSites = [
    ...userLinks.filter((l) => l.type === 'website'),
    ...CURATED_MEDIA.filter((l) => l.type === 'website'),
  ];

  const activeVideoId = activeVideo ? extractYouTubeVideoId(activeVideo.url) : null;

  return (
    <div className="space-y-6">
      {/* Verified Account Strip */}
      <div className="surface-card border rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl accent-soft-bg accent-text flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-main truncate">
              Email tasdiqlangan · {user?.email}
            </div>
            <div className="text-[11px] text-muted-app">
              YouTube videolari, foydali saytlar va shaxsiy havolalar ochiq
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="px-3 py-1.5 rounded-xl surface-muted border text-xs font-semibold text-sub flex items-center gap-1.5 hover:opacity-90"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Chiqish</span>
        </button>
      </div>

      {/* Inline YouTube Player */}
      {activeVideo && activeVideoId && (
        <div className="surface-card border rounded-3xl overflow-hidden shadow-lg">
          <div className="flex items-center justify-between px-4 py-3 border-b border-app-soft">
            <div className="flex items-center gap-2 min-w-0">
              <Youtube className="w-4 h-4 text-rose-500 shrink-0" />
              <h3 className="text-xs sm:text-sm font-bold text-main truncate">
                {activeVideo.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveVideo(null)}
              className="w-8 h-8 rounded-full surface-muted border text-sub flex items-center justify-center shrink-0"
              aria-label="Videoni yopish"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="aspect-video w-full bg-black">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${activeVideoId}?rel=0&autoplay=1`}
              title={activeVideo.title}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}

      {/* YouTube Videos Grid */}
      <section className="space-y-3">
        <div className="surface-card-alt border rounded-2xl px-3.5 py-2 flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-bold text-main flex items-center gap-2">
            <Youtube className="w-4 h-4 text-rose-500" />
            <span>YouTube Videolar</span>
          </h2>
          <span className="text-xs text-muted-app tabular-nums">{allVideos.length} ta</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {allVideos.map((video) => {
            const vid = extractYouTubeVideoId(video.url);
            const thumb = vid ? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` : '';
            return (
              <div
                key={video.id}
                className="surface-card border rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div
                  onClick={() => setActiveVideo(video)}
                  className="cursor-pointer group"
                >
                  <div className="relative aspect-video bg-slate-900 overflow-hidden">
                    {thumb && (
                      <img
                        src={thumb}
                        alt={video.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    )}
                    <div className="absolute inset-0 bg-black/35 flex items-center justify-center group-hover:bg-black/25 transition">
                      <div className="w-11 h-11 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-lg">
                        <PlayCircle className="w-6 h-6" />
                      </div>
                    </div>
                  </div>
                  <div className="p-3">
                    <h3 className="text-xs sm:text-sm font-bold text-main line-clamp-2">
                      {video.title}
                    </h3>
                    {video.description && (
                      <p className="text-[11px] text-muted-app line-clamp-2 mt-1">
                        {video.description}
                      </p>
                    )}
                  </div>
                </div>
                <div className="px-3 pb-3 pt-1 flex items-center justify-between gap-2 border-t border-app-soft">
                  <button
                    type="button"
                    onClick={() => setActiveVideo(video)}
                    className="glow-btn px-3 py-1.5 rounded-xl accent-fill text-white text-[11px] font-bold flex items-center gap-1"
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>Ko‘rish</span>
                  </button>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={video.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-xl surface-muted border text-sub hover:text-main"
                      title="YouTube da ochish"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    {!video.curated && (
                      <button
                        type="button"
                        onClick={() => handleDeleteLink(video.id)}
                        className="p-1.5 rounded-xl bg-rose-500/15 text-rose-500"
                        title="O‘chirish"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Websites Grid */}
      <section className="space-y-3">
        <div className="surface-card-alt border rounded-2xl px-3.5 py-2 flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-bold text-main flex items-center gap-2">
            <Globe className="w-4 h-4 accent-text" />
            <span>Foydali Saytlar</span>
          </h2>
          <span className="text-xs text-muted-app tabular-nums">{allSites.length} ta</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {allSites.map((site) => (
            <div
              key={site.id}
              className="surface-card border rounded-2xl p-3.5 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-xs sm:text-sm font-bold text-main">{site.title}</h3>
                  {!site.curated && (
                    <button
                      type="button"
                      onClick={() => handleDeleteLink(site.id)}
                      className="p-1 rounded-lg bg-rose-500/15 text-rose-500 shrink-0"
                      title="O‘chirish"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                {site.description && (
                  <p className="text-[11px] text-muted-app mt-1 line-clamp-2">
                    {site.description}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-app-soft">
                <button
                  type="button"
                  onClick={() => setActiveSite(site)}
                  className="glow-btn flex-1 py-1.5 px-3 rounded-xl accent-fill text-white text-[11px] font-bold"
                >
                  Ilovada ochish
                </button>
                <a
                  href={site.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-1.5 px-3 rounded-xl surface-muted border text-sub text-[11px] font-semibold flex items-center gap-1"
                >
                  <span>Saytga o‘tish</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Add Custom YouTube Video or Website Link */}
      <section className="surface-card border rounded-3xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Plus className="w-4 h-4 accent-text" />
          <h3 className="text-sm font-bold text-main">Yangi YouTube video yoki sayt qo‘shish</h3>
        </div>

        <form onSubmit={handleAddLink} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setNewType('youtube')}
              className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                newType === 'youtube'
                  ? 'accent-fill text-white border-transparent'
                  : 'surface-muted text-sub border-app'
              }`}
            >
              <Youtube className="w-4 h-4" />
              <span>YouTube Video</span>
            </button>
            <button
              type="button"
              onClick={() => setNewType('website')}
              className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                newType === 'website'
                  ? 'accent-fill text-white border-transparent'
                  : 'surface-muted text-sub border-app'
              }`}
            >
              <Globe className="w-4 h-4" />
              <span>Veb-sayt</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              maxLength={120}
              placeholder="Sarlavha (masalan: Fikus parvarishi) *"
              className="app-input w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm"
            />
            <input
              type="url"
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              maxLength={500}
              placeholder={
                newType === 'youtube'
                  ? 'https://www.youtube.com/watch?v=...'
                  : 'https://example.com'
              }
              className="app-input w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm"
            />
          </div>

          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            maxLength={280}
            placeholder="Qisqacha izoh (ixtiyoriy)"
            className="app-input w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm"
          />

          {formError && (
            <p className="text-xs text-rose-500 font-semibold">{formError}</p>
          )}

          <button
            type="submit"
            disabled={savingLink}
            className="glow-btn px-5 py-2.5 rounded-2xl accent-fill text-white text-xs sm:text-sm font-bold disabled:opacity-60"
          >
            {savingLink ? 'Saqlanmoqda...' : '+ Ro‘yxatga saqlash'}
          </button>
        </form>
      </section>

      {/* In-App Website Viewer Modal */}
      {activeSite && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-[2px] p-2 sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveSite(null);
          }}
        >
          <div className="w-full max-w-4xl h-[85vh] surface-card border rounded-3xl overflow-hidden flex flex-col shadow-2xl">
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-app-soft">
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-bold text-main truncate">
                  {activeSite.title}
                </h3>
                <p className="text-[11px] text-muted-app truncate">{activeSite.url}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={activeSite.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="glow-btn px-3 py-1.5 rounded-xl accent-fill text-white text-xs font-bold flex items-center gap-1"
                >
                  <span>Yangi oynada ochish</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => setActiveSite(null)}
                  className="w-8 h-8 rounded-full surface-muted border text-sub flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="relative flex-1 bg-white">
              <iframe
                src={activeSite.url}
                title={activeSite.title}
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                className="w-full h-full border-0"
              />
            </div>

            <div className="px-4 py-2 surface-card-alt border-t border-app-soft text-[11px] text-muted-app flex items-center justify-between">
              <span>
                Ayrim saytlar ichki ramkada ochilishni cheklashi mumkin — yuqoridagi "Yangi oynada
                ochish" tugmasidan foydalaning.
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
