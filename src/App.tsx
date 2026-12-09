import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Home,
  Armchair,
  Warehouse,
  Users,
  CalendarDays,
  FileText,
  ListTodo,
  Sparkles,
  Search,
  ArrowLeft,
  ArrowRight,
  Plus,
  Trash2,
  Upload,
  BookOpen,
  Download,
  ExternalLink,
  MapPin,
  ShoppingBag,
  Menu,
  X,
  Copy,
  Send,
  UserCog,
  Link2,
  Pencil,
  LogOut,
  KeyRound,
  Unlink,
  UserPlus,
  ShieldCheck,
  ShieldAlert,
  Camera,
  Phone,
  Mail,
  Image as ImageIcon,
  Check,
  Sun,
  CloudSun,
  Cloud,
  CloudFog,
  CloudRain,
  CloudSnow,
  CloudLightning,
} from 'lucide-react';
import { ContactWizard } from './ContactWizard';
import { MaterialImport, SwatchPicker, collectionsFor, deleteCollection, swatchSrc } from './Materials';
import { DEFAULT_PRIVACY_TEXT } from '../shared/privacy';
import {
  APPT_DURATIONS,
  APPT_TIMES,
  APPT_TYPES,
  CATEGORIES,
  DOC_LANGS,
  DOC_TYPES,
  LOCATIONS,
  ROLE_LABEL,
  SHOWROOMS,
  STATUSES,
  convert,
  formatMoney,
  isEmail,
  quoteTotal,
  type AssistantAnswer,
  type Weather,
  type InviteResult,
  type Bootstrap,
  type Client,
  type Config,
  type Currency,
  type DocumentRecord,
  type EmailRecord,
  type Product,
  type Quote,
  type Role,
  DEFAULT_SITE,
  siteSlug,
  type User,
  type PrivacySettings,
  type MaterialCollection,
  type MaterialSwatch,
} from '../shared/types';
import { ApiError, api, del, fileHref, formatSize, get, isDemo, openFile, patch, post, upload } from './api';
import { Img } from './Img';

type Page = 'Home' | 'Prodotti' | 'Stock' | 'Clienti' | 'Preventivi' | 'Agenda' | 'Attività' | 'AI' | 'Team';
const nav: { page: Page; label: string; Icon: React.ElementType; admin?: boolean }[] = [
  { page: 'Home', label: 'Home', Icon: Home },
  { page: 'Prodotti', label: 'Prodotti', Icon: Armchair },
  { page: 'Stock', label: 'Stock', Icon: Warehouse },
  { page: 'Clienti', label: 'Clienti', Icon: Users },
  { page: 'Preventivi', label: 'Preventivo', Icon: FileText },
  { page: 'Agenda', label: 'Agenda', Icon: CalendarDays },
  { page: 'Attività', label: 'Attività', Icon: ListTodo },
  { page: 'AI', label: 'Assistente', Icon: Sparkles },
  { page: 'Team', label: 'Team', Icon: UserCog, admin: true },
];
const navLabel = (p: Page) => nav.find(n => n.page === p)?.label || p;
/** Stato di stock → classe colore + testo (mai solo colore). */
const statusTone = (s: string) =>
  s === 'Disponibile' || s === 'Esposto' ? 'ok' : s === 'Riservato' ? 'warn' : s === 'In trasferimento' ? 'info' : s === 'Venduto' ? 'off' : '';
const StatusPill = ({ status }: { status: string }) => (
  <span className={'statusPill ' + statusTone(status)}>
    <i aria-hidden="true" />
    {status}
  </span>
);
const dayLabel = (d: string) => {
  const t = new Date();
  const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  const tomorrow = new Date(t.getTime() + 864e5);
  const long = new Date(d + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  return d === iso(t) ? `Oggi · ${long}` : d === iso(tomorrow) ? `Domani · ${long}` : long.charAt(0).toUpperCase() + long.slice(1);
};
const WEATHER_ICONS = { sun: Sun, partly: CloudSun, cloud: Cloud, fog: CloudFog, rain: CloudRain, snow: CloudSnow, storm: CloudLightning };
const WeatherIcon = ({ kind }: { kind: Weather['kind'] }) => {
  const Icon = WEATHER_ICONS[kind] || CloudSun;
  return <Icon size={20} strokeWidth={1.6} aria-hidden="true" />;
};
const greeting = () => {
  const h = new Date().getHours();
  return h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
};
const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = (d: string) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '');
const emptyClient = { name: '', email: '', phone: '', notes: '' };
type ProductDraft = {
  id?: string;
  brand: string;
  name: string;
  category: string;
  location: string;
  zone: string;
  status: string;
  currency: Currency;
  dims: string;
  description: string;
  images: string[];
  materials: string;
  colors: string;
  configs: { name: string; dims: string; price: string; listPrice: string }[];
  materialCollectionIds: string[];
};
const toDraft = (p?: Product): ProductDraft =>
  p
    ? {
        id: p.id,
        brand: p.brand,
        name: p.name,
        category: p.category,
        location: p.location,
        zone: p.zone,
        status: p.status,
        currency: p.currency,
        dims: p.dims,
        description: p.description || '',
        images: [...p.images],
        materials: p.materials.join(', '),
        colors: p.colors.join(', '),
        configs: p.configs.map(c => ({
          name: c.name,
          dims: c.dims,
          price: c.price === undefined ? '' : String(c.price),
          listPrice: c.listPrice === undefined ? '' : String(c.listPrice),
        })),
        materialCollectionIds: [...(p.materialCollectionIds ?? [])],
      }
    : {
        brand: '',
        name: '',
        category: 'Sedute',
        location: DEFAULT_SITE,
        zone: '',
        status: 'Esposto',
        currency: 'CHF',
        dims: '',
        description: '',
        images: [],
        materials: '',
        colors: '',
        configs: [{ name: 'Esemplare showroom', dims: '', price: '', listPrice: '' }],
        materialCollectionIds: [],
      };
const mailLabel: Record<string, string> = { sent: 'Inviata', outbox: 'Non consegnata (SMTP non configurato)', failed: 'Invio non riuscito' };

export default function App({ initial, onLogout }: { initial: Bootstrap; onLogout: () => void }) {
  const [data, setData] = useState<Bootstrap>(initial);
  const me = data.user;
  const isManager = me.role === 'admin' || me.role === 'manager';
  const { products, documents, clients, appointments, tasks, reservations, quote } = data;
  const materials: MaterialCollection[] = data.materials ?? [];
  const cart = quote.items;
  const [page, setPage] = useState<Page>('Home');
  const [detail, setDetail] = useState<string | null>(null);
  const [tab, setTab] = useState('Panoramica');
  const [photo, setPhoto] = useState(0);
  const [cfg, setCfg] = useState(0);
  const [material, setMaterial] = useState('');
  const [finish, setFinish] = useState('');
  const [swatch, setSwatch] = useState<MaterialSwatch | null>(null);
  const [importMat, setImportMat] = useState(false);
  const [search, setSearch] = useState('');
  const [weather, setWeather] = useState<Weather | null>(null);
  useEffect(() => {
    let alive = true;
    get<Weather | null>('/api/weather')
      .then(w => alive && setWeather(w))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [me.site]);
  const [location, setLocation] = useState('Tutte');
  const [status, setStatus] = useState('Tutti');
  const [category, setCategory] = useState('Tutti');
  const [view, setView] = useState<'Griglia' | 'Lista'>('Griglia');
  const [currency, setCurrencyState] = useState<Currency>(quote.currency);
  const [rate, setRateState] = useState(String(quote.rate));
  const [clientId, setClientIdState] = useState(quote.clientId || clients[0]?.id || '');
  const [newClient, setNewClient] = useState(emptyClient);
  const [editClient, setEditClient] = useState<string | null>(null);
  const [contact, setContact] = useState<{ initial?: Client; startAt?: 'data' | 'privacy'; select?: boolean } | null>(null);
  const [openClientId, setOpenClientId] = useState<string | null>(null);
  const [clientSearch, setClientSearch] = useState('');
  const [clientFilter, setClientFilter] = useState('Tutti');
  const [privacyDraft, setPrivacyDraft] = useState<PrivacySettings | null>(null);
  const [subject, setSubject] = useState(quote.subject);
  const [body, setBody] = useState(quote.body);
  const [showEmail, setShowEmail] = useState(false);
  const [showPrices, setShowPrices] = useState(quote.showPrices);
  const [mailTo, setMailTo] = useState('');
  const [attachPdf, setAttachPdf] = useState(true);
  const [attachDocs, setAttachDocs] = useState<string[]>([]);
  const [sendResult, setSendResult] = useState<{ quote: Quote; email: EmailRecord; skipped: string[] } | null>(null);
  const [docName, setDocName] = useState('');
  const [docType, setDocType] = useState('Catalogo prodotto');
  const [docLang, setDocLang] = useState('Italiano');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docUrl, setDocUrl] = useState('');
  const [docMode, setDocMode] = useState<'File' | 'Link'>('File');
  const [docError, setDocError] = useState('');
  const [linkDoc, setLinkDoc] = useState('');
  const [appMode, setAppMode] = useState<'Agenda' | 'Prenota' | 'Link'>('Agenda');
  const [appt, setAppt] = useState({
    client: '',
    email: '',
    clientId: '',
    site: me.site && SHOWROOMS.includes(me.site as never) ? me.site : DEFAULT_SITE,
    type: 'Consulenza arredo',
    date: today(),
    time: '11:00',
    duration: '60',
    notes: '',
    consultantId: me.id,
  });
  const [newTask, setNewTask] = useState('');
  const [taskAssignee, setTaskAssignee] = useState('');
  const [aiQuery, setAiQuery] = useState('');
  const [aiResult, setAiResult] = useState<AssistantAnswer | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toast, setToast] = useState<{ msg: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [history, setHistory] = useState<Quote[] | null>(null);
  const [editor, setEditor] = useState<ProductDraft | null>(null);
  const [team, setTeam] = useState<User[] | null>(null);
  const [newUser, setNewUser] = useState({ name: '', email: '', title: '', role: 'consultant' as Role, site: DEFAULT_SITE });
  const [sendInvite, setSendInvite] = useState(data.config.mailMode !== 'outbox');
  const [userError, setUserError] = useState('');
  const [invite, setInvite] = useState<(InviteResult & { name: string }) | null>(null);
  const shareInvite = (r: InviteResult & { name: string }) => {
    const text = `Ciao ${r.name.trim().split(/\s+/)[0]}, ecco il tuo link personale per entrare in myshowroom e scegliere la password (vale 7 giorni): ${r.inviteUrl}`;
    if (navigator.share) navigator.share({ title: 'Accesso a myshowroom', text }).catch(() => {});
    else copy(text);
  };
  const requestLink = (u: User, send: boolean) =>
    run('link' + u.id, async () => {
      const r = await post<InviteResult>(`/api/users/${u.id}/invite`, { send });
      setTeam(t => t!.map(y => (y.id === r.user.id ? r.user : y)));
      setInvite({ ...r, name: u.name });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  const [pwd, setPwd] = useState<{ current: string; next: string } | null>(null);
  const [dialog, setDialog] = useState<{ message: string; input?: boolean; text?: string; resolve: (v: string | null) => void } | null>(null);
  const [dialogValue, setDialogValue] = useState('');
  const ask = (message: string, input = false) =>
    new Promise<string | null>(resolve => {
      setDialogValue('');
      setDialog({ message, input, resolve });
    });
  const closeDialog = (v: string | null) => {
    dialog?.resolve(v);
    setDialog(null);
  };
  const [preview, setPreview] = useState<{ name: string; url: string } | null>(null);
  useEffect(() => {
    const h = (e: Event) => setPreview((e as CustomEvent).detail);
    window.addEventListener('ms:preview', h);
    return () => window.removeEventListener('ms:preview', h);
  }, []);
  const toastTimer = useRef<number | undefined>(undefined);
  const notify = (msg: string, error = false) => {
    setToast({ msg, error });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), error ? 6000 : 3500);
  };
  async function run<T>(key: string, fn: () => Promise<T>, ok?: string): Promise<T | undefined> {
    setBusy(key);
    try {
      const r = await fn();
      if (ok) notify(ok);
      return r;
    } catch (e) {
      notify(e instanceof ApiError ? e.message : 'Connessione non riuscita. Riprova.', true);
    } finally {
      setBusy(null);
    }
  }
  const setQuote = (q: Quote) => setData(d => ({ ...d, quote: q }));
  const refresh = () => get<Bootstrap>('/api/bootstrap').then(b => setData(b));

  const product = products.find(x => x.id === detail);
  const selectedConfig = product?.configs[cfg] || product?.configs[0];
  const customer: Client | undefined = clients.find(x => x.id === clientId) || clients[0];
  const exchange = Math.max(0.01, Number(rate) || 0.93);
  const money = (n: number, c: Currency) => formatMoney(convert(n, c, currency, exchange), currency);
  const priceBlock = (c: Config | undefined, cur: Currency) =>
    c?.price === undefined ? (
      <h2>Prezzo da verificare</h2>
    ) : c.listPrice && c.listPrice > c.price ? (
      <div className="priceStack">
        <div className="listPrice">
          <span>Prezzo di listino</span>
          <span>{money(c.listPrice, cur)}</span>
        </div>
        <div className="expoPrice">
          <span>Prezzo expo</span>
          <b>−{Math.round((1 - c.price / c.listPrice) * 100)}%</b>
        </div>
        <h2>{money(c.price, cur)}</h2>
      </div>
    ) : (
      <h2>{money(c.price, cur)}</h2>
    );
  const reservationOf = (id: string) => reservations.find(r => r.productId === id);
  const stockStatus = (p: Product) => (reservationOf(p.id) ? 'Riservato' : p.status);
  const userName = (id: string | null) => data.users.find(u => u.id === id)?.name || '';
  const filtered = useMemo(
    () =>
      products.filter(
        p =>
          (p.name + ' ' + p.brand + ' ' + p.category).toLowerCase().includes(search.toLowerCase()) &&
          (location === 'Tutte' || p.location === location) &&
          (status === 'Tutti' || stockStatus(p) === status) &&
          (category === 'Tutti' || p.category === category),
      ),
    [products, search, location, status, category, reservations],
  );
  // Home: foto di un prodotto reale (prima scelta: esposto con immagine caricata, non dimostrativa)
  const heroImage = useMemo(() => {
    const withPhoto = products.filter(p => p.images[0] && !p.images[0].includes('unsplash.com'));
    return (
      withPhoto.find(p => p.status === 'Esposto' && p.location === me.site) || withPhoto.find(p => p.status === 'Esposto') || withPhoto[0] || null
    );
  }, [products, me.site]);
  // Agenda: prossimi appuntamenti raggruppati per giorno, poi i passati (più recenti prima)
  const agendaGroups = useMemo(() => {
    const t = today();
    const groups: [string, typeof appointments, boolean][] = [];
    for (const a of appointments.filter(x => x.date >= t)) {
      const label = dayLabel(a.date);
      const g = groups.find(x => x[0] === label);
      if (g) g[1].push(a);
      else groups.push([label, [a], false]);
    }
    const past = appointments.filter(x => x.date < t).reverse();
    if (past.length) groups.push(['Passati', past, true]);
    return groups;
  }, [appointments]);
  const total = quoteTotal(cart, currency, exchange);
  const quoteText = cart
    .map(
      (x, i) =>
        `${i + 1}. ${x.brand} — ${x.productName}\n${x.config} · ${x.dims}\n${x.material} / ${x.color}${showPrices ? '\n' + money(x.price, x.currency) : ''}`,
    )
    .join('\n\n');
  const mailContent =
    body +
    '\n\n' +
    (cart.length ? 'PRODOTTI SELEZIONATI\n\n' + quoteText + (showPrices ? '\n\nTotale indicativo: ' + formatMoney(total, currency) : '') : '');
  const freeTimes = APPT_TIMES.filter(t => !appointments.some(a => a.site === appt.site && a.date === appt.date && a.time === t));
  useEffect(() => {
    if (freeTimes.length && !freeTimes.includes(appt.time as never)) setAppt(a => ({ ...a, time: freeTimes[0] }));
  }, [freeTimes.join(), appt.time]);
  const quoteDocs = documents.filter(d => d.productIds.some(id => cart.some(i => i.productId === id)));

  // ── sincronizzazione bozza preventivo ──
  const patchQuote = (p: Partial<Quote>) =>
    patch<Quote>(`/api/quotes/${quote.id}`, p)
      .then(setQuote)
      .catch(e => notify(e.message, true));
  const setCurrency = (c: Currency) => {
    setCurrencyState(c);
    patchQuote({ currency: c });
  };
  const rateTimer = useRef<number | undefined>(undefined);
  const setRate = (v: string) => {
    setRateState(v);
    window.clearTimeout(rateTimer.current);
    const n = Number(v);
    if (n >= 0.01) rateTimer.current = window.setTimeout(() => patchQuote({ rate: n }), 600);
  };
  const setClientId = (id: string) => {
    setClientIdState(id);
    if (quote.clientId !== id) patchQuote({ clientId: id || null });
  };
  useEffect(() => {
    setMailTo(customer?.email || '');
  }, [customer?.id, customer?.email]);
  useEffect(() => {
    if (page === 'Preventivi' && !detail)
      get<Quote[]>('/api/quotes')
        .then(setHistory)
        .catch(() => {});
  }, [page, detail, quote.id]);
  useEffect(() => {
    if (page === 'Team' && me.role === 'admin')
      get<User[]>('/api/users')
        .then(setTeam)
        .catch(() => {});
  }, [page]);

  const goto = (p: Page) => {
    setPage(p);
    setDetail(null);
    setShowEmail(false);
    setMobileMenu(false);
    window.scrollTo(0, 0);
  };
  const openProduct = (id: string) => {
    const p = products.find(x => x.id === id)!;
    setDetail(id);
    setTab('Panoramica');
    setPhoto(0);
    setCfg(0);
    setMaterial(p.materials[0]);
    setFinish(p.colors[0]);
    setSwatch(null);
    setDocError('');
    setMobileMenu(false);
    window.scrollTo(0, 0);
  };
  const openEmail = () => {
    setSendResult(null);
    setAttachPdf(true);
    setAttachDocs(quoteDocs.filter(d => d.fileId).map(d => d.id));
    setShowEmail(true);
  };

  const saveDoc = async () => {
    if (!product || !docName.trim()) return;
    setDocError('');
    if (docMode === 'File') {
      if (!docFile || (docFile.type !== 'application/pdf' && !docFile.name.toLowerCase().endsWith('.pdf'))) {
        setDocError('Seleziona un file PDF valido.');
        return;
      }
      if (docFile.size > data.config.maxUploadMb * 1048576) {
        setDocError(`Il PDF supera il limite di ${data.config.maxUploadMb} MB.`);
        return;
      }
    } else if (!/^https?:\/\//.test(docUrl)) {
      setDocError('Inserisci un link valido.');
      return;
    }
    setBusy('doc');
    try {
      let fileId: string | undefined;
      if (docMode === 'File') {
        const f = await upload(docFile!.type ? docFile! : new File([docFile!], docFile!.name, { type: 'application/pdf' }));
        fileId = f.id;
      }
      const d = await post<DocumentRecord>('/api/documents', {
        name: docName,
        type: docType,
        language: docLang,
        fileId,
        externalUrl: docMode === 'Link' ? docUrl : undefined,
        productIds: [product.id],
      });
      setData(x => ({ ...x, documents: [...x.documents, d] }));
      setDocName('');
      setDocFile(null);
      setDocUrl('');
      notify('Documento salvato e condiviso con il team');
    } catch (e) {
      setDocError(e instanceof ApiError ? e.message : 'Caricamento non riuscito.');
    } finally {
      setBusy(null);
    }
  };
  const replaceDoc = (d: DocumentRecord) => setData(x => ({ ...x, documents: x.documents.map(y => (y.id === d.id ? d : y)) }));
  const removeDoc = async (d: DocumentRecord) => {
    if (!product) return;
    const shared = d.productIds.length > 1;
    if (shared) {
      if (await ask('Scollegare questo documento dal prodotto? Resterà disponibile per gli altri prodotti.'))
        run('doc', () => patch<DocumentRecord>(`/api/documents/${d.id}`, { unlinkProductId: product.id }).then(replaceDoc));
    } else if (await ask('Eliminare questo documento?'))
      run(
        'doc',
        () => del(`/api/documents/${d.id}`).then(() => setData(x => ({ ...x, documents: x.documents.filter(y => y.id !== d.id) }))),
        'Documento eliminato',
      );
  };
  const addCart = () => {
    if (!product || selectedConfig?.price === undefined) return;
    run(
      'cart',
      async () => {
        setQuote(
          await post<Quote>(`/api/quotes/${quote.id}/items`, {
            productId: product.id,
            configIndex: product.configs.indexOf(selectedConfig),
            ...(swatch ? { swatchId: swatch.id } : { material, color: finish }),
          }),
        );
        goto('Preventivi');
      },
      'Aggiunto al preventivo',
    );
  };
  const reserve = () => {
    if (!product || stockStatus(product) === 'Riservato') return;
    run(
      'reserve',
      async () => {
        const r = await post<Bootstrap['reservations'][number]>('/api/reservations', { productId: product.id, clientId: customer?.id });
        setData(d => ({ ...d, reservations: [...d.reservations, r] }));
      },
      `Riservato per ${customer?.name || 'cliente'}`,
    );
  };
  const copy = (s: string) =>
    navigator.clipboard
      .writeText(s)
      .then(() => notify('Copiato'))
      .catch(() => setDialog({ message: 'Copia il testo:', text: s, resolve: () => {} }));
  const quotePdf = (q: Quote) => {
    if (q.status === 'sent' && q.pdfFileId) {
      openFile(q.pdfFileId, `Proposta ${q.number}.pdf`);
      return;
    }
    const w = isDemo() ? null : window.open('about:blank', '_blank'); // aperta subito: Safari iOS blocca le finestre aperte dopo un'attesa
    run('pdf', async () => {
      const r = await post<{ fileId: string; fileName: string }>(`/api/quotes/${q.id}/pdf`);
      if (w) w.location.href = fileHref(r.fileId);
      else await openFile(r.fileId, r.fileName);
    }).then(() => {
      if (w && w.location.href === 'about:blank') w.close();
    });
  };
  const sendQuote = () =>
    run('send', async () => {
      await patch(`/api/quotes/${quote.id}`, { clientId: customer?.id || null, currency, rate: exchange, showPrices, subject, body });
      const r = await post<{ quote: Quote; email: EmailRecord; nextDraft: Quote; skipped: string[] }>(`/api/quotes/${quote.id}/send`, {
        to: mailTo,
        subject,
        body,
        showPrices,
        attachPdf,
        documentIds: attachDocs,
      });
      setSendResult(r);
      setQuote(r.nextDraft);
      setHistory(h => [r.quote, ...(h || [])]);
      if (customer && !customer.email) setData(d => ({ ...d, clients: d.clients.map(c => (c.id === customer.id ? { ...c, email: mailTo } : c)) }));
      notify(
        r.email.status === 'sent'
          ? `Proposta ${r.quote.number} inviata`
          : r.email.status === 'outbox'
            ? 'Proposta registrata: SMTP non configurato'
            : 'Invio email non riuscito',
        r.email.status === 'failed',
      );
    });
  const saveClient = () =>
    run(
      'client',
      async () => {
        if (editClient) {
          const c = await patch<Client>(`/api/clients/${editClient}`, newClient);
          setData(d => ({ ...d, clients: d.clients.map(x => (x.id === c.id ? c : x)) }));
          setEditClient(null);
        } else {
          const c = await post<Client>('/api/clients', newClient);
          setData(d => ({ ...d, clients: [...d.clients, c] }));
          setClientId(c.id);
        }
        setNewClient(emptyClient);
      },
      'Cliente salvato',
    );
  const saveAppt = () =>
    run(
      'appt',
      async () => {
        const a = await post<Bootstrap['appointments'][number]>('/api/appointments', { ...appt, clientId: appt.clientId || null });
        setData(d => ({ ...d, appointments: [...d.appointments, a].sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time)) }));
        setAppMode('Agenda');
        setAppt(a => ({ ...a, client: '', email: '', clientId: '', notes: '' }));
      },
      'Appuntamento salvato',
    );
  const addTask = () => {
    if (!newTask.trim()) return;
    run('task', async () => {
      const t = await post<Bootstrap['tasks'][number]>('/api/tasks', { name: newTask, assigneeId: taskAssignee || null });
      setData(d => ({ ...d, tasks: [...d.tasks, t] }));
      setNewTask('');
    });
  };
  const askAi = (q: string) => {
    setAiQuery(q);
    run('ai', async () => setAiResult(await post<AssistantAnswer>('/api/assistant', { q })));
  };
  const saveProduct = () => {
    if (!editor) return;
    const e = editor;
    const list = (s: string) =>
      s
        .split(',')
        .map(x => x.trim())
        .filter(Boolean);
    const payload = {
      brand: e.brand,
      name: e.name,
      category: e.category,
      location: e.location,
      zone: e.zone,
      status: e.status,
      currency: e.currency,
      dims: e.dims,
      description: e.description,
      images: e.images,
      materials: list(e.materials),
      colors: list(e.colors),
      configs: e.configs.map(c => ({
        name: c.name,
        dims: c.dims || 'Da verificare',
        price: c.price === '' ? undefined : Number(c.price),
        listPrice: c.listPrice === '' ? undefined : Number(c.listPrice),
      })),
      materialCollectionIds: e.materialCollectionIds,
    };
    run(
      'product',
      async () => {
        const p = e.id ? await patch<Product>(`/api/products/${e.id}`, payload) : await post<Product>('/api/products', payload);
        setData(d => ({ ...d, products: e.id ? d.products.map(x => (x.id === p.id ? p : x)) : [...d.products, p] }));
        setEditor(null);
        if (!e.id) openProduct(p.id);
        else {
          setCfg(0);
          setPhoto(0);
        }
      },
      'Scheda prodotto salvata',
    );
  };
  const deleteProduct = async () => {
    if (!editor?.id || !(await ask('Eliminare definitivamente questo prodotto?'))) return;
    const id = editor.id;
    run(
      'product',
      async () => {
        await del(`/api/products/${id}`);
        await refresh();
        setEditor(null);
        setDetail(null);
      },
      'Prodotto eliminato',
    );
  };
  const uploadImages = (files: FileList | null) => {
    const list = [...(files || [])];
    if (!list.length || !editor) return;
    run(
      'img',
      async () => {
        for (const f of list) {
          const r = await upload(f);
          setEditor(e => e && { ...e, images: [...e.images, fileHref(r.id)] });
        }
      },
      list.length > 1 ? `${list.length} foto caricate` : 'Foto caricata',
    );
  };
  const logout = () => post('/api/auth/logout').finally(onLogout);
  const bookingUrl = (site: string) => `${location_origin()}/book/${siteSlug(site)}`;

  const button = (label: React.ReactNode, action: () => void, secondary = false, disabled = false, key?: string) => (
    <button type="button" className={'btn ' + (secondary ? 'secondary' : '')} onClick={action} disabled={disabled || (!!key && busy === key)}>
      {key && busy === key ? 'Attendere…' : label}
    </button>
  );
  const field = (label: string, element: React.ReactNode, required = false) => (
    <label className="field">
      <span>
        {label}
        {required && (
          <abbr className="req" title="Obbligatorio">
            *
          </abbr>
        )}
      </span>
      {element}
    </label>
  );
  const select = (value: string, onChange: (v: string) => void, options: readonly string[], label?: string) => (
    <select value={value} onChange={e => onChange(e.target.value)} aria-label={label}>
      {options.map(x => (
        <option key={x}>{x}</option>
      ))}
    </select>
  );
  const pageHeading = (eyebrow: string, title: string, subtitle: string, action?: React.ReactNode) => (
    <div className="pageHeading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action && <div className="pageActions">{action}</div>}
    </div>
  );
  const clientSelect = (
    <div className="selectWithAction">
      <select value={customer?.id || ''} onChange={e => setClientId(e.target.value)}>
        {clients.length === 0 && <option value="">Nessun cliente registrato</option>}
        {clients.map(c => (
          <option key={c.id} value={c.id}>
            {c.name}
            {c.company ? ` · ${c.company}` : ''}
          </option>
        ))}
      </select>
      <button type="button" className="iconBtn" title="Nuovo contatto" aria-label="Nuovo contatto" onClick={() => setContact({ select: true })}>
        <UserPlus size={17} />
      </button>
    </div>
  );
  const visibleNav = nav.filter(n => !n.admin || me.role === 'admin');

  return (
    <div className="shell">
      <aside className={'sidebar ' + (mobileMenu ? 'open' : '')}>
        <div className="brand" role="link" tabIndex={0} onClick={() => goto('Home')} onKeyDown={e => e.key === 'Enter' && goto('Home')}>
          <strong>myshowroom</strong>
          <small>by Peverelli Design</small>
        </div>
        <nav aria-label="Sezioni">
          {visibleNav.map(({ page: p, label, Icon }) => (
            <button
              key={p}
              className={'navItem ' + (page === p ? 'active' : '')}
              aria-current={page === p ? 'page' : undefined}
              onClick={() => goto(p)}
            >
              <Icon size={18} strokeWidth={1.6} />
              <span>{label}</span>
              {p === 'Preventivi' && cart.length > 0 && <em className="navCount">{cart.length}</em>}
            </button>
          ))}
        </nav>
        <div className="sideFooter">
          <div className="userBox">
            <strong>{me.name}</strong>
            <small>
              {me.title || ROLE_LABEL[me.role]} · {me.site}
            </small>
            <span>
              <button onClick={() => setPwd({ current: '', next: '' })}>
                <KeyRound size={13} /> Password
              </button>
              <button onClick={logout}>
                <LogOut size={13} /> Esci
              </button>
            </span>
          </div>
          {data.config.demo && <small>Demo nel browser · Dati illustrativi</small>}
        </div>
      </aside>
      {mobileMenu && <div className="sideScrim" onClick={() => setMobileMenu(false)} />}
      <div className="main">
        <header className="topbar">
          <button
            className="iconBtn mobileMenu"
            onClick={() => setMobileMenu(!mobileMenu)}
            aria-label={mobileMenu ? 'Chiudi menu' : 'Apri menu'}
            aria-expanded={mobileMenu}
          >
            {mobileMenu ? <X /> : <Menu />}
          </button>
          <div className="mobileBrand">
            <strong>myshowroom</strong>
            <small>by Peverelli Design</small>
          </div>
          <span className="topTag">{detail && product ? `${navLabel(page)} / ${product.name}` : navLabel(page)}</span>
          <div className="topActions">
            <button className="topBtn" title="Nuovo contatto" aria-label="Nuovo contatto" onClick={() => setContact({})}>
              <UserPlus size={18} strokeWidth={1.7} />
              <span>Nuovo contatto</span>
            </button>
            <button
              className="topBtn ghost"
              title="Apri il preventivo in corso"
              aria-label={`Preventivo in corso: ${cart.length} articoli`}
              onClick={() => goto('Preventivi')}
            >
              <ShoppingBag size={18} strokeWidth={1.7} />
              <span>Preventivo</span>
              <em className={'count' + (cart.length ? '' : ' zero')}>{cart.length}</em>
            </button>
          </div>
        </header>
        <main className="content">
          {detail && product ? (
            <>
              <button className="back" onClick={() => setDetail(null)}>
                <ArrowLeft size={16} /> Torna ai prodotti
              </button>
              <div className="productHero">
                <div>
                  <Img className="heroPhoto" loading="eager" src={product.images[photo] || product.images[0] || ''} alt={product.name} />
                  <div className="thumbs">
                    {product.images.map((src, i) => (
                      <button
                        className={photo === i ? 'selected' : ''}
                        key={src + i}
                        onClick={() => setPhoto(i)}
                        aria-label={`Mostra foto ${i + 1}`}
                        aria-pressed={photo === i}
                      >
                        <Img src={src} alt={`Foto ${i + 1}`} />
                      </button>
                    ))}
                  </div>
                  {product.images.some(s => s.includes('unsplash.com')) && (
                    <p className="hint">Fotografie dimostrative: sostituire con immagini ufficiali o foto reali dello showroom.</p>
                  )}
                </div>
                <div className="productSummary">
                  <span className="eyebrow">{product.brand.toUpperCase()}</span>
                  <h1>{product.name}</h1>
                  <p>{product.category}</p>
                  <div className="summaryRow">
                    <MapPin size={17} />
                    {product.location}
                    {product.zone ? ` · ${product.zone}` : ''}
                  </div>
                  <StatusPill status={stockStatus(product)} />
                  {priceBlock(selectedConfig, product.currency)}
                  <p className="hint">Prezzi indicativi, da confermare con il listino ufficiale.</p>
                  {swatch && (
                    <button type="button" className="swatchSelected compact" onClick={() => setTab('Materiali & Colori')}>
                      <Img src={swatchSrc(swatch)} alt="" />
                      <span>
                        <small>FINITURA</small>
                        <strong>
                          {materials.find(c => c.id === swatch.collectionId)?.name} · {swatch.name}
                        </strong>
                      </span>
                    </button>
                  )}
                  {button('Aggiungi al preventivo', addCart, false, selectedConfig?.price === undefined, 'cart')}
                  {button(
                    stockStatus(product) === 'Riservato' ? 'Prodotto riservato' : `Riserva per ${customer?.name || 'cliente'}`,
                    reserve,
                    true,
                    stockStatus(product) === 'Riservato' || product.status === 'Venduto',
                    'reserve',
                  )}
                  {isManager &&
                    button(
                      <>
                        <Pencil size={14} /> Modifica scheda
                      </>,
                      () => setEditor(toDraft(product)),
                      true,
                    )}
                </div>
              </div>
              <div className="tabs" role="tablist" aria-label="Sezioni della scheda">
                {['Panoramica', 'Galleria', 'Composizioni', 'Materiali & Colori', 'Disponibilità', 'Prezzi', 'Cataloghi & Documenti'].map(t => (
                  <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'selected' : ''} onClick={() => setTab(t)}>
                    {t}
                  </button>
                ))}
              </div>
              {tab === 'Panoramica' && (
                <section className="panel">
                  <h3>Informazioni prodotto</h3>
                  <div className="spec">
                    <span>Brand</span>
                    <strong>{product.brand}</strong>
                  </div>
                  <div className="spec">
                    <span>Modello</span>
                    <strong>{product.name}</strong>
                  </div>
                  <div className="spec">
                    <span>Dimensioni</span>
                    <strong>{product.dims}</strong>
                  </div>
                  <div className="spec">
                    <span>Sede</span>
                    <strong>{product.location}</strong>
                  </div>
                  {product.description && <p className="description">{product.description}</p>}
                </section>
              )}
              {tab === 'Galleria' &&
                (product.images.length ? (
                  <div className="photoGrid">
                    {product.images.map((src, i) => (
                      <Img key={i} src={src} alt={`${product.name} ${i + 1}`} />
                    ))}
                  </div>
                ) : (
                  <section className="panel">
                    <div className="empty">
                      <BookOpen />
                      <p>Nessuna immagine caricata.</p>
                    </div>
                  </section>
                ))}
              {tab === 'Composizioni' && (
                <section className="panel">
                  <h3>Composizioni</h3>
                  {product.configs.map((c, i) => (
                    <button key={i} className={'option ' + (cfg === i ? 'selected' : '')} onClick={() => setCfg(i)}>
                      <strong>{c.name}</strong>
                      <span>{c.dims}</span>
                      <span>
                        {c.price === undefined
                          ? 'Prezzo da verificare'
                          : (c.listPrice && c.listPrice > c.price ? `Listino ${money(c.listPrice, product.currency)} · Expo ` : '') +
                            money(c.price, product.currency)}
                      </span>
                    </button>
                  ))}
                </section>
              )}
              {tab === 'Materiali & Colori' &&
                (() => {
                  const cols = collectionsFor(product, materials);
                  const swCol = swatch ? cols.find(c => c.id === swatch.collectionId) : undefined;
                  return (
                    <section className="panel">
                      {cols.length > 0 && (
                        <>
                          <div className="swatchIntro">
                            <h3>Rivestimenti {product.brand}</h3>
                            {isManager && (
                              <button className="btn secondary" onClick={() => setImportMat(true)}>
                                <Upload size={15} /> Importa campionario
                              </button>
                            )}
                          </div>
                          {swatch && swCol ? (
                            <div className="swatchSelected">
                              <Img src={swatchSrc(swatch)} alt="" />
                              <span>
                                <small>FINITURA SCELTA</small>
                                <strong>
                                  {swCol.name} · {swatch.name}
                                </strong>
                              </span>
                              <button className="linkBtn" onClick={() => setSwatch(null)}>
                                Togli
                              </button>
                            </div>
                          ) : (
                            <p className="hint">Tocca un campione per sceglierlo: entrerà nel preventivo con la sua foto.</p>
                          )}
                          <SwatchPicker
                            collections={cols}
                            selected={swatch}
                            onSelect={setSwatch}
                            canManage={isManager}
                            onDeleteCollection={async c => {
                              if (await ask(`Eliminare la collezione ${c.name} (${c.swatches.length} campioni)?`))
                                run(
                                  'mat',
                                  async () => {
                                    await deleteCollection(c);
                                    setData(d => ({ ...d, materials: d.materials.filter(x => x.id !== c.id) }));
                                    if (swatch?.collectionId === c.id) setSwatch(null);
                                  },
                                  'Collezione eliminata',
                                );
                            }}
                          />
                        </>
                      )}
                      {cols.length === 0 && isManager && (
                        <div className="swatchIntro">
                          <p className="hint">Nessun campionario per {product.brand}.</p>
                          <button className="btn secondary" onClick={() => setImportMat(true)}>
                            <Upload size={15} /> Importa campionario
                          </button>
                        </div>
                      )}
                      {(product.materials.some(m => m !== 'Da verificare') || !cols.length) && (
                        <>
                          <h3>{cols.length ? 'Materiali dell’esemplare in esposizione' : 'Materiali'}</h3>
                          <div className="chips">
                            {product.materials.map(m => (
                              <button
                                className={!swatch && material === m ? 'chosen' : ''}
                                onClick={() => {
                                  setSwatch(null);
                                  setMaterial(m);
                                }}
                                key={m}
                              >
                                {m}
                              </button>
                            ))}
                          </div>
                          <h3>Colori e finiture</h3>
                          <div className="chips">
                            {product.colors.map(c => (
                              <button
                                className={!swatch && finish === c ? 'chosen' : ''}
                                onClick={() => {
                                  setSwatch(null);
                                  setFinish(c);
                                }}
                                key={c}
                              >
                                {c}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                      <p className="hint">La compatibilità delle combinazioni va verificata nei cataloghi ufficiali.</p>
                    </section>
                  );
                })()}
              {tab === 'Disponibilità' && (
                <section className="panel">
                  <h3>Disponibilità fisica</h3>
                  {[
                    ['Sede', product.location],
                    ['Zona', product.zone],
                    ['Stato', stockStatus(product)],
                    ['Dimensioni', product.dims],
                    ...(reservationOf(product.id)
                      ? [
                          ['Riservato per', reservationOf(product.id)!.client],
                          ['Riservato da', `${userName(reservationOf(product.id)!.userId)} · ${fmtDate(reservationOf(product.id)!.createdAt)}`],
                        ]
                      : []),
                  ].map(([k, v]) => (
                    <div className="spec" key={k}>
                      <span>{k}</span>
                      <strong>{v}</strong>
                    </div>
                  ))}
                  {reservationOf(product.id) &&
                    (reservationOf(product.id)!.userId === me.id || isManager) &&
                    button(
                      'Rimuovi riserva',
                      () =>
                        run(
                          'reserve',
                          () =>
                            del(`/api/reservations/${product.id}`).then(() =>
                              setData(d => ({ ...d, reservations: d.reservations.filter(x => x.productId !== product.id) })),
                            ),
                          'Riserva rimossa',
                        ),
                      true,
                      false,
                      'reserve',
                    )}
                </section>
              )}
              {tab === 'Prezzi' && (
                <section className="panel">
                  <h3>Pricing</h3>
                  <div className="inlineFields">
                    {field(
                      'Valuta',
                      select(currency, v => setCurrency(v as Currency), ['CHF', 'EUR']),
                    )}
                    {field('1 CHF = EUR', <input type="number" step="0.01" value={rate} onChange={e => setRate(e.target.value)} />)}
                  </div>
                  {priceBlock(selectedConfig, product.currency)}
                  <p className="hint">Cambio manuale, applicato anche al preventivo in corso.</p>
                </section>
              )}
              {tab === 'Cataloghi & Documenti' && (
                <div className="docLayout">
                  <section className="panel">
                    <h3>
                      <Upload size={19} /> Carica documento
                    </h3>
                    <div className="segmented">
                      <button className={docMode === 'File' ? 'chosen' : ''} onClick={() => setDocMode('File')}>
                        Carica PDF
                      </button>
                      <button className={docMode === 'Link' ? 'chosen' : ''} onClick={() => setDocMode('Link')}>
                        Inserisci link
                      </button>
                    </div>
                    {docMode === 'File' ? (
                      <div className="uploadBox">
                        <Upload size={30} />
                        <p>Seleziona un catalogo PDF</p>
                        <input
                          aria-label="Seleziona PDF"
                          type="file"
                          accept="application/pdf,.pdf"
                          onChange={e => {
                            const f = e.target.files?.[0] || null;
                            setDocFile(f);
                            if (f && !docName) setDocName(f.name.replace(/\.pdf$/i, ''));
                          }}
                        />
                        <small>{docFile ? `${docFile.name} · ${formatSize(docFile.size)}` : 'Nessun file selezionato'}</small>
                      </div>
                    ) : (
                      field('URL catalogo', <input value={docUrl} onChange={e => setDocUrl(e.target.value)} placeholder="https://.../catalogo.pdf" />)
                    )}
                    {field(
                      'Nome documento',
                      <input value={docName} onChange={e => setDocName(e.target.value)} placeholder="Es. Catalogo Le Bambole" />,
                    )}
                    {field('Tipologia', select(docType, setDocType, DOC_TYPES))}
                    {field('Lingua', select(docLang, setDocLang, DOC_LANGS))}
                    {docError && <p className="error">{docError}</p>}
                    {button(busy === 'doc' ? 'Caricamento…' : 'Salva documento', saveDoc, false, !docName.trim() || busy === 'doc')}
                    <p className="hint">Archivio condiviso con il team · PDF fino a {data.config.maxUploadMb} MB.</p>
                    {documents.some(d => !d.productIds.includes(product.id)) && (
                      <>
                        <div className="filterLabel">COLLEGA UN CATALOGO GIÀ CARICATO</div>
                        <div className="taskAdd">
                          <select value={linkDoc} onChange={e => setLinkDoc(e.target.value)}>
                            <option value="">Seleziona documento…</option>
                            {documents
                              .filter(d => !d.productIds.includes(product.id))
                              .map(d => (
                                <option key={d.id} value={d.id}>
                                  {d.name} · {d.type}
                                </option>
                              ))}
                          </select>
                          <button
                            className="btn"
                            disabled={!linkDoc}
                            title="Collega"
                            onClick={() =>
                              run(
                                'doc',
                                () =>
                                  patch<DocumentRecord>(`/api/documents/${linkDoc}`, { linkProductId: product.id }).then(d => {
                                    replaceDoc(d);
                                    setLinkDoc('');
                                  }),
                                'Documento collegato',
                              )
                            }
                          >
                            <Link2 size={17} />
                          </button>
                        </div>
                      </>
                    )}
                  </section>
                  <section className="panel">
                    <h3>
                      <BookOpen size={19} /> Documenti associati
                    </h3>
                    {documents.filter(d => d.productIds.includes(product.id)).length === 0 ? (
                      <div className="empty">
                        <BookOpen />
                        <p>Nessun catalogo associato.</p>
                      </div>
                    ) : (
                      documents
                        .filter(d => d.productIds.includes(product.id))
                        .map(d => (
                          <div className="document" key={d.id}>
                            <FileText size={25} />
                            <div className="documentInfo">
                              <strong>{d.name}</strong>
                              <small>
                                {d.type} · {d.language}
                              </small>
                              <small>{d.fileName ? `${d.fileName} · ${formatSize(d.size)}` : 'Collegamento esterno'}</small>
                              {d.productIds.length > 1 && (
                                <small>
                                  Collegato anche a:{' '}
                                  {d.productIds
                                    .filter(id => id !== product.id)
                                    .map(id => products.find(p => p.id === id)?.name)
                                    .filter(Boolean)
                                    .join(', ')}
                                </small>
                              )}
                            </div>
                            <div className="docActions">
                              {d.fileId ? (
                                <>
                                  <button className="btn secondary" onClick={() => openFile(d.fileId!, d.fileName || 'catalogo.pdf')}>
                                    <ExternalLink size={15} /> Apri
                                  </button>
                                  <button
                                    className="btn secondary"
                                    title="Scarica"
                                    onClick={() => openFile(d.fileId!, d.fileName || 'catalogo.pdf', true)}
                                  >
                                    <Download size={15} />
                                  </button>
                                </>
                              ) : (
                                <a className="btn secondary" href={d.externalUrl!} target="_blank" rel="noreferrer">
                                  <ExternalLink size={15} /> Apri
                                </a>
                              )}
                              <button className="iconBtn" title={d.productIds.length > 1 ? 'Scollega' : 'Elimina'} onClick={() => removeDoc(d)}>
                                {d.productIds.length > 1 ? <Unlink size={16} /> : <Trash2 size={16} />}
                              </button>
                            </div>
                          </div>
                        ))
                    )}
                  </section>
                </div>
              )}
            </>
          ) : (
            <>
              {page === 'Home' && (
                <>
                  <div className="homeHero">
                    {heroImage && <Img className="heroImg" loading="eager" src={heroImage.images[0]} alt="" />}
                    <div className="heroOverlay">
                      <span className="eyebrow">Peverelli Design · {me.site}</span>
                      <h1>
                        {greeting()} {me.name.trim().split(/\s+/)[0]}
                      </h1>
                      {weather ? (
                        <p className="heroWeather">
                          <WeatherIcon kind={weather.kind} />
                          <span>
                            Oggi a {weather.site}: <strong>{weather.temp}°</strong> · {weather.label.toLowerCase()} · max {weather.max}° / min{' '}
                            {weather.min}°{weather.rain !== null && weather.rain >= 30 ? ` · pioggia ${weather.rain}%` : ''}
                          </span>
                        </p>
                      ) : (
                        <p>Prodotti, disponibilità e clienti di tutte le sedi, in un unico spazio.</p>
                      )}
                    </div>
                    {heroImage && (
                      <button type="button" className="heroCredit" onClick={() => openProduct(heroImage.id)}>
                        {heroImage.brand} · {heroImage.name} <ArrowRight size={14} />
                      </button>
                    )}
                  </div>
                  <div className="searchBar">
                    <Search size={19} aria-hidden="true" />
                    <input
                      aria-label="Cerca nei prodotti"
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') goto('Prodotti');
                      }}
                      placeholder="Cerca prodotto, brand, categoria..."
                    />
                    <button className="btn" onClick={() => goto('Prodotti')}>
                      Cerca <ArrowRight size={16} />
                    </button>
                  </div>
                  <div className="statGrid">
                    {[
                      { n: products.length, t: 'Prodotti in collezione', p: 'Prodotti' as Page },
                      { n: products.filter(x => x.status === 'Esposto').length, t: 'Esposti in showroom', p: 'Stock' as Page },
                      { n: appointments.filter(a => a.date >= today()).length, t: 'Appuntamenti in programma', p: 'Agenda' as Page },
                      { n: cart.length, t: 'Articoli nel preventivo', p: 'Preventivi' as Page },
                    ].map(s => (
                      <button className="stat" onClick={() => goto(s.p)} key={s.t}>
                        <strong>{s.n}</strong>
                        <span>{s.t}</span>
                        <ArrowRight size={16} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                  <h2 className="sectionTitle">Accesso rapido</h2>
                  <div className="quickGrid">
                    {[
                      { t: 'Controlla lo stock', d: 'Cosa c’è in ogni sede e se è libero', p: 'Stock' as Page, Icon: Warehouse },
                      { t: 'Prepara un preventivo', d: 'Dalla selezione alla proposta al cliente', p: 'Preventivi' as Page, Icon: FileText },
                      { t: 'Apri i clienti', d: 'Contatti, consensi e proposte inviate', p: 'Clienti' as Page, Icon: Users },
                      { t: 'Fissa un appuntamento', d: 'Agenda condivisa e link di prenotazione', p: 'Agenda' as Page, Icon: CalendarDays },
                    ].map(x => (
                      <button className="quick" onClick={() => goto(x.p)} key={x.t}>
                        <x.Icon size={22} strokeWidth={1.5} />
                        <strong>{x.t}</strong>
                        <span>{x.d}</span>
                        <ArrowRight size={17} />
                      </button>
                    ))}
                  </div>
                </>
              )}
              {(page === 'Prodotti' || page === 'Stock') && (
                <>
                  {pageHeading(
                    page === 'Stock' ? 'Stock' : 'Collezione',
                    page === 'Stock' ? 'Disponibilità per sede' : 'Prodotti',
                    page === 'Stock'
                      ? 'Dove si trova ogni pezzo e se è esposto, riservato o venduto.'
                      : 'I prodotti delle sedi Peverelli, con composizioni, finiture e prezzi.',
                    isManager ? (
                      <button className="btn" onClick={() => setEditor(toDraft())}>
                        <Plus size={16} /> Nuovo prodotto
                      </button>
                    ) : undefined,
                  )}
                  <div className="searchBar">
                    <Search size={19} aria-hidden="true" />
                    <input
                      aria-label="Cerca prodotti"
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                      placeholder="Cerca per brand, modello o categoria"
                    />
                    {search && (
                      <button type="button" className="iconBtn" aria-label="Cancella ricerca" onClick={() => setSearch('')}>
                        <X size={16} />
                      </button>
                    )}
                  </div>
                  <div className="filterBar">
                    <div className="filterGroup wide">
                      <span className="filterLabel" id="f-sede">
                        Sede
                      </span>
                      <div className="chips" role="group" aria-labelledby="f-sede">
                        {['Tutte', ...LOCATIONS].map(x => (
                          <button key={x} className={location === x ? 'chosen' : ''} aria-pressed={location === x} onClick={() => setLocation(x)}>
                            {x}
                          </button>
                        ))}
                      </div>
                    </div>
                    <label className="filterGroup">
                      <span className="filterLabel">Categoria</span>
                      {select(category, setCategory, ['Tutti', ...CATEGORIES])}
                    </label>
                    <label className="filterGroup">
                      <span className="filterLabel">Stato</span>
                      {select(status, setStatus, ['Tutti', ...STATUSES])}
                    </label>
                  </div>
                  <div className="resultsBar">
                    <span className="resultsCount" aria-live="polite">
                      {filtered.length === 1 ? '1 prodotto' : `${filtered.length} prodotti`}
                      {(location !== 'Tutte' || category !== 'Tutti' || status !== 'Tutti' || search) && (
                        <button
                          type="button"
                          className="linkBtn"
                          onClick={() => {
                            setLocation('Tutte');
                            setCategory('Tutti');
                            setStatus('Tutti');
                            setSearch('');
                          }}
                        >
                          Azzera filtri
                        </button>
                      )}
                    </span>
                    <div className="segmented" role="group" aria-label="Vista">
                      <button className={view === 'Griglia' ? 'chosen' : ''} aria-pressed={view === 'Griglia'} onClick={() => setView('Griglia')}>
                        Griglia
                      </button>
                      <button className={view === 'Lista' ? 'chosen' : ''} aria-pressed={view === 'Lista'} onClick={() => setView('Lista')}>
                        Lista
                      </button>
                    </div>
                  </div>
                  <div className={view === 'Griglia' ? 'productGrid' : 'productList'}>
                    {filtered.map(p => (
                      <button key={p.id} className="productCard" onClick={() => openProduct(p.id)}>
                        <Img src={p.images[0] || ''} alt={p.name} />
                        <div className="productMeta">
                          <small>{p.brand}</small>
                          <strong>{p.name}</strong>
                          <span>
                            <MapPin size={13} aria-hidden="true" />
                            {p.location}
                            {page === 'Stock' && p.zone ? ` · ${p.zone}` : ''}
                          </span>
                          <span className="metaRow">
                            <b>{formatMoney(p.price, p.currency)}</b>
                            <StatusPill status={stockStatus(p)} />
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                  {filtered.length === 0 && (
                    <div className="empty">
                      <Search />
                      <strong>Nessun prodotto trovato</strong>
                      <p>Prova a cambiare sede, categoria o stato, oppure azzera i filtri.</p>
                      {button(
                        'Azzera filtri',
                        () => {
                          setLocation('Tutte');
                          setCategory('Tutti');
                          setStatus('Tutti');
                          setSearch('');
                        },
                        true,
                      )}
                    </div>
                  )}
                </>
              )}
              {page === 'Clienti' && (
                <>
                  {pageHeading('Relazioni', 'Clienti', 'Contatti, consensi privacy, appuntamenti e proposte di ogni cliente.')}
                  <div className="clientActions">
                    <button type="button" className="btn" onClick={() => setContact({})}>
                      <UserPlus size={16} /> Nuovo contatto
                    </button>
                    <button type="button" className="btn secondary" onClick={() => setContact({})}>
                      <Camera size={16} /> Scansiona biglietto
                    </button>
                    {me.role === 'admin' && (
                      <button
                        type="button"
                        className="btn secondary"
                        onClick={() =>
                          get<PrivacySettings>('/api/settings/privacy')
                            .then(setPrivacyDraft)
                            .catch(() => notify('Informativa non disponibile', true))
                        }
                      >
                        <ShieldCheck size={16} /> Informativa privacy
                      </button>
                    )}
                  </div>
                  <div className="searchBar">
                    <Search size={19} />
                    <input
                      value={clientSearch}
                      onChange={e => setClientSearch(e.target.value)}
                      placeholder="Cerca nome, azienda, email, telefono..."
                    />
                  </div>
                  <div className="chips">
                    {['Tutti', 'Privacy da firmare', 'Privacy firmata', 'Consenso marketing'].map(x => (
                      <button key={x} className={clientFilter === x ? 'chosen' : ''} onClick={() => setClientFilter(x)}>
                        {x}
                      </button>
                    ))}
                  </div>
                  {(() => {
                    const q = clientSearch.trim().toLowerCase();
                    const list = clients
                      .filter(
                        c =>
                          (!q || [c.name, c.company, c.email, c.phone, c.mobile, c.role].join(' ').toLowerCase().includes(q)) &&
                          (clientFilter === 'Tutti' ||
                            (clientFilter === 'Privacy da firmare' && !c.privacySignedAt) ||
                            (clientFilter === 'Privacy firmata' && !!c.privacySignedAt) ||
                            (clientFilter === 'Consenso marketing' && c.marketingConsent === true)),
                      )
                      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
                    return (
                      <section className="panel">
                        <div className="filterLabel">{list.length} CONTATTI</div>
                        {clients.length === 0 && (
                          <div className="empty">
                            <Users />
                            <p>Nessun contatto. Usa “Nuovo contatto” o scansiona un biglietto da visita.</p>
                          </div>
                        )}
                        {clients.length > 0 && list.length === 0 && (
                          <div className="empty">
                            <p>Nessun contatto corrisponde alla ricerca.</p>
                          </div>
                        )}
                        {list.map(c => (
                          <div className={'clientCard ' + (openClientId === c.id ? 'active' : '')} key={c.id}>
                            <button onClick={() => setOpenClientId(openClientId === c.id ? null : c.id)}>
                              <Users size={20} />
                              <span>
                                <strong>{c.name}</strong>
                                <small>{[c.company, c.role].filter(Boolean).join(' · ') || c.email || '—'}</small>
                              </span>
                              <span className="clientBadges">
                                {c.privacySignedAt ? (
                                  <b className="badge ok">
                                    <ShieldCheck size={12} /> Privacy
                                  </b>
                                ) : (
                                  <b className="badge warn">
                                    <ShieldAlert size={12} /> Da firmare
                                  </b>
                                )}
                                {c.marketingConsent && <b className="badge">Marketing</b>}
                              </span>
                            </button>
                            {openClientId === c.id && (
                              <div className="clientDetail">
                                <dl>
                                  {c.email && (
                                    <>
                                      <dt>
                                        <Mail size={13} /> Email
                                      </dt>
                                      <dd>
                                        <a href={`mailto:${c.email}`}>{c.email}</a>
                                      </dd>
                                    </>
                                  )}
                                  {(c.mobile || c.phone) && (
                                    <>
                                      <dt>
                                        <Phone size={13} /> Telefono
                                      </dt>
                                      <dd>
                                        {[c.mobile, c.phone].filter(Boolean).map(t => (
                                          <a key={t} href={`tel:${t.replace(/[^+\d]/g, '')}`}>
                                            {t}
                                          </a>
                                        ))}
                                      </dd>
                                    </>
                                  )}
                                  {c.website && (
                                    <>
                                      <dt>Sito</dt>
                                      <dd>
                                        <a href={/^https?:/.test(c.website) ? c.website : `https://${c.website}`} target="_blank" rel="noreferrer">
                                          {c.website}
                                        </a>
                                      </dd>
                                    </>
                                  )}
                                  {c.address && (
                                    <>
                                      <dt>
                                        <MapPin size={13} /> Indirizzo
                                      </dt>
                                      <dd>{c.address}</dd>
                                    </>
                                  )}
                                  <dt>Showroom</dt>
                                  <dd>
                                    {c.site || '—'} · registrato da {userName(c.ownerId) || '—'} il{' '}
                                    {new Date(c.createdAt).toLocaleDateString('it-IT')}
                                    {c.source === 'biglietto' ? ' · da biglietto' : ''}
                                  </dd>
                                  <dt>Privacy</dt>
                                  <dd>
                                    {c.privacySignedAt
                                      ? `Firmata il ${new Date(c.privacySignedAt).toLocaleDateString('it-IT')} · marketing ${c.marketingConsent ? 'sì' : 'no'}`
                                      : 'Non ancora firmata'}
                                  </dd>
                                </dl>
                                {c.notes && <p className="hint">{c.notes}</p>}
                                <div className="actionRow">
                                  {button('Invia proposta', () => {
                                    if (!cart.length) {
                                      notify('Aggiungi prima almeno un prodotto al preventivo.', true);
                                      return;
                                    }
                                    setClientId(c.id);
                                    openEmail();
                                  })}
                                  {button(
                                    'Appuntamento',
                                    () => {
                                      setAppt(a => ({ ...a, client: c.name, email: c.email, clientId: c.id }));
                                      goto('Agenda');
                                      setAppMode('Prenota');
                                    },
                                    true,
                                  )}
                                  {button(
                                    <>
                                      <ShieldCheck size={14} /> {c.privacySignedAt ? 'Rifirma privacy' : 'Firma privacy'}
                                    </>,
                                    () => setContact({ initial: c, startAt: 'privacy' }),
                                    !!c.privacySignedAt,
                                  )}
                                  {c.consentFileId &&
                                    button(
                                      <>
                                        <FileText size={14} /> Modulo firmato
                                      </>,
                                      () => openFile(c.consentFileId!, `Privacy ${c.name}.pdf`),
                                      true,
                                    )}
                                  {c.cardFileId &&
                                    button(
                                      <>
                                        <ImageIcon size={14} /> Biglietto
                                      </>,
                                      () => openFile(c.cardFileId!, `Biglietto ${c.name}.jpg`),
                                      true,
                                    )}
                                  {button(
                                    <>
                                      <Pencil size={14} /> Modifica
                                    </>,
                                    () => setContact({ initial: c }),
                                    true,
                                  )}
                                  <button
                                    className="iconBtn"
                                    title="Elimina contatto"
                                    onClick={async () => {
                                      if (await ask(`Eliminare ${c.name}? Verranno cancellati anche il biglietto e il modulo privacy.`))
                                        run(
                                          'client',
                                          () =>
                                            del(`/api/clients/${c.id}`).then(() =>
                                              setData(d => ({ ...d, clients: d.clients.filter(x => x.id !== c.id) })),
                                            ),
                                          'Contatto eliminato',
                                        );
                                    }}
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </section>
                    );
                  })()}
                  {privacyDraft && (
                    <div className="modalBackdrop" onClick={() => setPrivacyDraft(null)}>
                      <div className="modal wide" onClick={e => e.stopPropagation()}>
                        <div className="modalHeader">
                          <h2>Informativa privacy</h2>
                          <button className="iconBtn" onClick={() => setPrivacyDraft(null)}>
                            <X />
                          </button>
                        </div>
                        <p className="hint">
                          È il testo che i clienti leggono e firmano. Completa i campi tra [parentesi quadre] e falla verificare dal consulente
                          privacy. Ogni modulo firmato conserva la versione del testo accettato (attuale: {privacyDraft.version}).
                        </p>
                        <textarea
                          className="privacyEditor"
                          value={privacyDraft.text}
                          onChange={e => setPrivacyDraft({ ...privacyDraft, text: e.target.value })}
                        />
                        {/\[[A-Z .]+\]/.test(privacyDraft.text) && <p className="hint warn">Mancano ancora dei dati tra [parentesi quadre].</p>}
                        <div className="actionRow">
                          {button(
                            'Salva informativa',
                            () =>
                              run('privacy', async () => {
                                const p = await api<PrivacySettings>('PUT', '/api/settings/privacy', { text: privacyDraft.text });
                                setPrivacyDraft(null);
                                notify(`Informativa salvata (versione ${p.version})`);
                              }),
                            false,
                            !privacyDraft.text.trim(),
                            'privacy',
                          )}
                          {button('Ripristina bozza iniziale', () => setPrivacyDraft({ ...privacyDraft, text: DEFAULT_PRIVACY_TEXT }), true)}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
              {page === 'Preventivi' && (
                <>
                  {pageHeading('Proposta', 'Preventivo', 'Scegli il cliente, controlla gli articoli e invia la proposta.')}
                  <section className="panel">
                    {field('Cliente', clientSelect)}
                    {field(
                      'Valuta',
                      select(currency, v => setCurrency(v as Currency), ['CHF', 'EUR']),
                    )}
                    {cart.length === 0 ? (
                      <div className="empty">
                        <ShoppingBag />
                        <p>Nessun prodotto selezionato.</p>
                        {button('Apri prodotti', () => goto('Prodotti'))}
                      </div>
                    ) : (
                      cart.map(x => (
                        <div className="quoteItem" key={x.id}>
                          {x.swatchFileId && <Img className="quoteSwatch" src={`/api/files/${x.swatchFileId}`} alt="" />}
                          <div>
                            <strong>{x.productName}</strong>
                            <small>
                              {x.config} · {x.material} / {x.color}
                            </small>
                            <b>{money(x.price, x.currency)}</b>
                          </div>
                          <button
                            className="iconBtn"
                            title="Rimuovi"
                            onClick={() => run('cart', async () => setQuote(await del<Quote>(`/api/quotes/${quote.id}/items/${x.id}`)))}
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      ))
                    )}
                    <div className="quoteTotal">
                      <span>Totale indicativo</span>
                      <strong>{formatMoney(total, currency)}</strong>
                    </div>
                    <div className="actionRow">
                      {button('Prepara email', openEmail, false, !cart.length)}
                      {button(
                        <>
                          <Download size={15} /> PDF
                        </>,
                        () => quotePdf(quote),
                        true,
                        !cart.length,
                        'pdf',
                      )}
                      {button('Copia riepilogo', () => copy(quoteText + '\n\nTotale: ' + formatMoney(total, currency)), true, !cart.length)}
                    </div>
                    <p className="hint">PDF intestato Peverelli Design, allegato automaticamente all’email insieme ai cataloghi selezionati.</p>
                  </section>
                  <section className="panel">
                    <h3>Proposte inviate</h3>
                    {history === null ? (
                      <p className="hint">Caricamento…</p>
                    ) : history.length === 0 ? (
                      <div className="empty">
                        <FileText />
                        <p>Nessuna proposta inviata.</p>
                      </div>
                    ) : (
                      history.map(q => (
                        <div className="quoteItem" key={q.id}>
                          <div>
                            <strong>
                              {q.number} · {q.clientName || 'Cliente'}
                            </strong>
                            <small>
                              {fmtDate(q.sentAt || '')} · {q.items.length} {q.items.length === 1 ? 'prodotto' : 'prodotti'}
                              {isManager && q.createdByName ? ` · ${q.createdByName}` : ''}
                            </small>
                            <small className={'mailState ' + (q.emailStatus || '')}>{q.emailStatus ? mailLabel[q.emailStatus] : '—'}</small>
                            <b>{formatMoney(q.total, q.currency)}</b>
                          </div>
                          <div className="docActions">
                            {q.pdfFileId && (
                              <button className="btn secondary" title="PDF" onClick={() => openFile(q.pdfFileId!, `Proposta ${q.number}.pdf`)}>
                                <Download size={15} />
                              </button>
                            )}
                            <button
                              className="btn secondary"
                              title="Duplica nella bozza"
                              onClick={() =>
                                run('dup', async () => setQuote(await post<Quote>(`/api/quotes/${q.id}/duplicate`)), 'Prodotti copiati nella bozza')
                              }
                            >
                              <Copy size={15} />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </section>
                </>
              )}
              {page === 'Agenda' && (
                <>
                  {pageHeading('Appuntamenti', 'Agenda', 'Agenda condivisa delle sedi e link di prenotazione per i clienti.')}
                  <div className="segmented modeTabs" role="tablist" aria-label="Agenda">
                    {(['Agenda', 'Prenota', 'Link'] as const).map(x => (
                      <button
                        key={x}
                        role="tab"
                        aria-selected={appMode === x}
                        className={appMode === x ? 'chosen' : ''}
                        onClick={() => setAppMode(x)}
                      >
                        {x === 'Link' ? 'Link clienti' : x === 'Prenota' ? 'Nuovo' : 'Appuntamenti'}
                      </button>
                    ))}
                  </div>
                  {appMode === 'Prenota' ? (
                    <section className="panel formPanel">
                      <h3>Nuovo appuntamento</h3>
                      {field(
                        'Nome cliente',
                        <input
                          value={appt.client}
                          list="clientNames"
                          onChange={e => {
                            const c = clients.find(x => x.name === e.target.value);
                            setAppt({ ...appt, client: e.target.value, clientId: c?.id || '', email: c?.email || appt.email });
                          }}
                        />,
                        true,
                      )}
                      <datalist id="clientNames">
                        {clients.map(c => (
                          <option key={c.id} value={c.name} />
                        ))}
                      </datalist>
                      {field('Email', <input type="email" value={appt.email} onChange={e => setAppt({ ...appt, email: e.target.value })} />)}
                      {field(
                        'Tipologia',
                        select(appt.type, v => setAppt({ ...appt, type: v }), APPT_TYPES),
                      )}
                      {field(
                        'Showroom',
                        select(appt.site, v => setAppt({ ...appt, site: v }), SHOWROOMS),
                      )}
                      {field(
                        'Consulente',
                        <select value={appt.consultantId} onChange={e => setAppt({ ...appt, consultantId: e.target.value })}>
                          {data.users.map(u => (
                            <option key={u.id} value={u.id}>
                              {u.name}
                            </option>
                          ))}
                        </select>,
                      )}
                      <div className="inlineFields">
                        {field(
                          'Data',
                          <input type="date" min={today()} value={appt.date} onChange={e => setAppt({ ...appt, date: e.target.value })} />,
                          true,
                        )}
                        {field(
                          'Orario',
                          freeTimes.length ? (
                            select(appt.time, v => setAppt({ ...appt, time: v }), freeTimes)
                          ) : (
                            <input disabled value="Nessun orario libero" />
                          ),
                          true,
                        )}
                      </div>
                      {field(
                        'Durata',
                        select(appt.duration, v => setAppt({ ...appt, duration: v }), APPT_DURATIONS),
                      )}
                      {field('Note', <textarea value={appt.notes} onChange={e => setAppt({ ...appt, notes: e.target.value })} />)}
                      {button(
                        'Salva appuntamento',
                        saveAppt,
                        false,
                        !appt.client.trim() || !appt.date || !freeTimes.includes(appt.time as never) || (!!appt.email && !isEmail(appt.email)),
                        'appt',
                      )}
                      <p className="hint">Agenda condivisa: gli orari già occupati nella sede non sono selezionabili.</p>
                    </section>
                  ) : appMode === 'Agenda' ? (
                    <section className="agendaList">
                      {appointments.length === 0 ? (
                        <div className="panel empty">
                          <CalendarDays />
                          <strong>Nessun appuntamento</strong>
                          <p>Fissa il primo incontro o condividi il link di prenotazione con i clienti.</p>
                          {button('Nuovo appuntamento', () => setAppMode('Prenota'))}
                        </div>
                      ) : (
                        agendaGroups.map(([label, list, past]) => (
                          <div className={'dayGroup' + (past ? ' past' : '')} key={label}>
                            <h3 className="dayLabel">{label}</h3>
                            {list.map(a => (
                              <div className={'appointment' + (a.date < today() ? ' past' : '')} key={a.id}>
                                <div className="apptTime">
                                  <strong>{a.time}</strong>
                                  <small>{a.duration} min</small>
                                  {past && <small>{fmtDate(a.date)}</small>}
                                </div>
                                <div className="apptBody">
                                  <strong>
                                    {a.client}
                                    {a.source === 'online' && <span className="tag">Prenotato online</span>}
                                  </strong>
                                  <span>
                                    {a.type} · {a.site}
                                    {a.consultantId ? ` · ${userName(a.consultantId)}` : ''}
                                  </span>
                                  {a.notes && <span className="apptNotes">{a.notes}</span>}
                                </div>
                                <div className="actionRow">
                                  {a.email &&
                                    button(
                                      <>
                                        <Send size={14} /> Invia conferma
                                      </>,
                                      () =>
                                        run('confirm' + a.id, async () => {
                                          const r = await post<EmailRecord>(`/api/appointments/${a.id}/confirm`);
                                          notify(
                                            r.status === 'sent' ? `Conferma con invito calendario inviata a ${a.email}` : mailLabel[r.status],
                                            r.status === 'failed',
                                          );
                                        }),
                                      true,
                                      false,
                                      'confirm' + a.id,
                                    )}
                                  <button
                                    className="iconBtn danger"
                                    title="Elimina appuntamento"
                                    aria-label={`Elimina appuntamento con ${a.client}`}
                                    onClick={async () => {
                                      if (
                                        await ask(
                                          `Eliminare l’appuntamento con ${a.client} del ${fmtDate(a.date)} alle ${a.time}? L’operazione non si può annullare.`,
                                        )
                                      )
                                        run('appt', () =>
                                          del(`/api/appointments/${a.id}`).then(() =>
                                            setData(d => ({ ...d, appointments: d.appointments.filter(z => z.id !== a.id) })),
                                          ),
                                        );
                                    }}
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        ))
                      )}
                    </section>
                  ) : (
                    <section className="panel formPanel">
                      <h3>Link di prenotazione</h3>
                      <p className="lead">
                        Condividi con i clienti il link di prenotazione dello showroom: gli orari liberi sono sincronizzati con questa agenda e il
                        cliente riceve la conferma con invito calendario.
                      </p>
                      {SHOWROOMS.map(s => (
                        <div className="document" key={s}>
                          <CalendarDays size={22} />
                          <div className="documentInfo">
                            <strong>{s}</strong>
                            <small>{bookingUrl(s)}</small>
                          </div>
                          <div className="docActions">
                            <button className="btn secondary" onClick={() => copy(bookingUrl(s))}>
                              <Copy size={15} /> Copia link
                            </button>
                            <a
                              className="btn secondary"
                              href={isDemo() ? `#/book/${siteSlug(s)}` : `/book/${siteSlug(s)}`}
                              target={isDemo() ? undefined : '_blank'}
                              rel="noreferrer"
                              aria-label={`Apri la pagina di prenotazione di ${s}`}
                              title="Apri la pagina"
                            >
                              <ExternalLink size={15} /> Apri
                            </a>
                          </div>
                        </div>
                      ))}
                    </section>
                  )}
                </>
              )}
              {page === 'Attività' && (
                <>
                  {pageHeading('Promemoria', 'Attività', 'Le cose da fare, tue e del team.')}
                  <section className="panel formPanel">
                    <div className="taskAdd">
                      <input
                        aria-label="Nuova attività"
                        value={newTask}
                        onChange={e => setNewTask(e.target.value)}
                        placeholder="Scrivi una nuova attività e premi Invio"
                        onKeyDown={e => {
                          if (e.key === 'Enter') addTask();
                        }}
                      />
                      <select className="assignee" value={taskAssignee} onChange={e => setTaskAssignee(e.target.value)} aria-label="Assegna a">
                        <option value="">Per tutti</option>
                        {data.users.map(u => (
                          <option key={u.id} value={u.id}>
                            {u.name}
                          </option>
                        ))}
                      </select>
                      <button className="btn" disabled={!newTask.trim() || busy === 'task'} onClick={addTask}>
                        <Plus size={17} /> Aggiungi
                      </button>
                    </div>
                    {tasks.length === 0 && (
                      <div className="empty">
                        <ListTodo />
                        <strong>Nessuna attività</strong>
                        <p>Aggiungi un promemoria per te o per un collega.</p>
                      </div>
                    )}
                    {tasks.map(t => (
                      <div className="task" key={t.id}>
                        <label>
                          <input
                            type="checkbox"
                            checked={t.done}
                            onChange={e => {
                              const done = e.target.checked;
                              setData(d => ({ ...d, tasks: d.tasks.map(x => (x.id === t.id ? { ...x, done } : x)) }));
                              patch(`/api/tasks/${t.id}`, { done }).catch(err => notify(err.message, true));
                            }}
                          />
                          <span className={t.done ? 'done' : ''}>
                            {t.name}
                            {t.assigneeId && <small> · {userName(t.assigneeId)}</small>}
                          </span>
                        </label>
                        <button
                          className="iconBtn danger"
                          aria-label={`Elimina attività: ${t.name}`}
                          title="Elimina attività"
                          onClick={async () =>
                            (await ask(`Eliminare l’attività “${t.name}”?`)) &&
                            run('task', () =>
                              del(`/api/tasks/${t.id}`).then(() => setData(d => ({ ...d, tasks: d.tasks.filter(x => x.id !== t.id) }))),
                            )
                          }
                        >
                          <X size={16} />
                        </button>
                      </div>
                    ))}
                    {tasks.length > 0 && (
                      <p className="hint">
                        {tasks.filter(t => t.done).length} di {tasks.length} completate
                      </p>
                    )}
                  </section>
                </>
              )}
              {page === 'AI' && (
                <>
                  {pageHeading('Ricerca', 'Assistente', 'Fai una domanda sull’inventario: risponde solo con i dati reali.')}
                  <div className="assistLayout">
                    <section className="panel">
                      <h3>
                        <Sparkles size={20} strokeWidth={1.6} /> Cosa cerchi?
                      </h3>
                      <textarea
                        aria-label="Domanda per l’assistente"
                        rows={4}
                        value={aiQuery}
                        onChange={e => {
                          setAiQuery(e.target.value);
                          setAiResult(null);
                        }}
                        placeholder="Es. Quali prodotti Maxalto abbiamo in magazzino?"
                      />
                      {button(
                        <>
                          <Search size={15} /> Cerca nell’inventario
                        </>,
                        () => askAi(aiQuery),
                        false,
                        !aiQuery.trim(),
                        'ai',
                      )}
                      {aiResult && (
                        <>
                          <p className="aiAnswer">{aiResult.answer}</p>
                          <p className="hint">
                            {aiResult.mode === 'llm'
                              ? 'Risposta formulata dal modello sui soli dati dell’inventario.'
                              : 'Ricerca sull’inventario reale per parole chiave e sinonimi: nessun dato inventato.'}
                          </p>
                          {aiResult.productIds
                            .map(id => products.find(p => p.id === id))
                            .filter(Boolean)
                            .map(p => (
                              <button className="option" key={p!.id} onClick={() => openProduct(p!.id)}>
                                <strong>{p!.name}</strong>
                                <span>
                                  {p!.brand} · {p!.location} · {stockStatus(p!)}
                                </span>
                              </button>
                            ))}
                          {aiResult.documentIds
                            .map(id => documents.find(d => d.id === id))
                            .filter(Boolean)
                            .map(d => (
                              <button
                                className="option"
                                key={d!.id}
                                onClick={() =>
                                  d!.fileId ? openFile(d!.fileId, d!.fileName || 'catalogo.pdf') : window.open(d!.externalUrl!, '_blank')
                                }
                              >
                                <strong>
                                  <BookOpen size={14} /> {d!.name}
                                </strong>
                                <span>
                                  {d!.type} · {d!.language}
                                </span>
                              </button>
                            ))}
                        </>
                      )}
                    </section>
                    <div className="suggestions">
                      <span className="filterLabel">Domande frequenti</span>
                      {['Prodotti disponibili in magazzino', 'Tavoli presenti a Como Città', 'Sedute in esposizione', 'Prodotti Maxalto'].map(q => (
                        <button key={q} onClick={() => askAi(q)}>
                          {q}
                          <ArrowRight size={16} />
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
              {page === 'Team' && me.role === 'admin' && (
                <>
                  {pageHeading('Amministrazione', 'Team', 'Accessi, ruoli e sedi delle persone che usano myshowroom.')}
                  {invite && (
                    <section className="panel invitePanel" aria-live="polite">
                      <div className="invitePanelHead">
                        <span className="okMark" aria-hidden="true">
                          <Check size={18} />
                        </span>
                        <div>
                          <h3>Link di accesso per {invite.name}</h3>
                          <p>
                            {invite.email?.status === 'sent'
                              ? `Email inviata a ${invite.user.email} dalla tua casella. Puoi anche copiare il link e mandarlo per messaggio.`
                              : invite.email?.status === 'failed'
                                ? `L’email a ${invite.user.email} non è partita (${invite.email.error || 'errore del server di posta'}): copia il link e mandalo tu.`
                                : `Manda questo link a ${invite.name.trim().split(/\s+/)[0]} per email o messaggio: aprendolo sceglierà la sua password.`}
                          </p>
                        </div>
                        <button className="iconBtn" aria-label="Chiudi" onClick={() => setInvite(null)}>
                          <X size={18} />
                        </button>
                      </div>
                      <div className="inviteLink">
                        <input readOnly value={invite.inviteUrl} aria-label="Link di accesso" onFocus={e => e.target.select()} />
                        {button(
                          <>
                            <Copy size={15} /> Copia link
                          </>,
                          () => copy(invite.inviteUrl),
                        )}
                        {button(
                          <>
                            <Send size={15} /> Condividi
                          </>,
                          () => shareInvite(invite),
                          true,
                        )}
                      </div>
                      <p className="hint">
                        Valido fino al {new Date(invite.expiresAt).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}, utilizzabile una
                        sola volta. Dopo, {invite.name.trim().split(/\s+/)[0]} entra da {location_origin()} con email e password.
                      </p>
                    </section>
                  )}
                  <div className="teamLayout">
                    <section className="panel">
                      <h3>Nuovo utente</h3>
                      {field('Nome e cognome', <input value={newUser.name} onChange={e => setNewUser({ ...newUser, name: e.target.value })} />, true)}
                      {field(
                        'Email',
                        <input type="email" value={newUser.email} onChange={e => setNewUser({ ...newUser, email: e.target.value })} />,
                        true,
                      )}
                      {field(
                        'Qualifica (facoltativa)',
                        <input
                          value={newUser.title}
                          placeholder="es. Interior Designer"
                          onChange={e => setNewUser({ ...newUser, title: e.target.value })}
                        />,
                      )}
                      {field(
                        'Permessi',
                        <select value={newUser.role} onChange={e => setNewUser({ ...newUser, role: e.target.value as Role })}>
                          {(Object.keys(ROLE_LABEL) as Role[]).map(r => (
                            <option key={r} value={r}>
                              {ROLE_LABEL[r]}
                            </option>
                          ))}
                        </select>,
                      )}
                      <p className="hint roleHint">
                        {newUser.role === 'consultant'
                          ? 'Consulente: consulta prodotti e stock, gestisce clienti, agenda e preventivi.'
                          : newUser.role === 'manager'
                            ? 'Responsabile showroom: come il consulente, in più modifica schede prodotto, cataloghi e campionari.'
                            : 'Amministratore: accesso completo, compresa la gestione del team.'}
                      </p>
                      {field(
                        'Sede',
                        select(newUser.site, v => setNewUser({ ...newUser, site: v }), LOCATIONS),
                      )}
                      {data.config.mailMode !== 'outbox' && (
                        <label className="checkline">
                          <input type="checkbox" checked={sendInvite} onChange={e => setSendInvite(e.target.checked)} />
                          Invia il link anche per email, dalla mia casella
                        </label>
                      )}
                      {userError && (
                        <p className="error" role="alert">
                          {userError}
                        </p>
                      )}
                      {button(
                        'Crea utente e genera il link',
                        () => {
                          if (!newUser.name.trim()) return setUserError('Inserisci nome e cognome.');
                          if (!isEmail(newUser.email.trim())) return setUserError('Inserisci un’email valida, es. nome@peverellidesign.com.');
                          setUserError('');
                          run('user', async () => {
                            const r = await post<InviteResult>('/api/users', { ...newUser, email: newUser.email.trim(), sendInvite });
                            setTeam(t => [...(t || []), r.user]);
                            setInvite({ ...r, name: r.user.name });
                            setNewUser({ name: '', email: '', title: '', role: 'consultant', site: DEFAULT_SITE });
                            refresh();
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          });
                        },
                        false,
                        false,
                        'user',
                      )}
                      <p className="hint">
                        Non serve inventare una password: la persona riceve un link personale, valido 7 giorni, e sceglie la sua password da sola.
                        {data.config.mailMode === 'microsoft' &&
                          ' Usa il suo indirizzo Outlook aziendale: preventivi e conferme partiranno dalla sua casella.'}
                      </p>
                    </section>
                    <section className="panel">
                      <h3>Utenti {team && <small className="count">{team.length}</small>}</h3>
                      {(team || []).map(u => (
                        <div className={'clientCard' + (u.active ? '' : ' inactive')} key={u.id}>
                          <div className="teamRow">
                            <span>
                              <strong>
                                {u.name}
                                {u.id === me.id && <span className="tag">Tu</span>}
                                {!u.active && <span className="tag">Disattivato</span>}
                                {u.active && u.pending && <span className="tag warn">Invito in attesa</span>}
                              </strong>
                              <small>
                                {u.title ? `${u.title} · ` : ''}
                                {u.email}
                              </small>
                            </span>
                            <select
                              aria-label={`Permessi di ${u.name}`}
                              value={u.role}
                              disabled={u.id === me.id}
                              onChange={e =>
                                run(
                                  'user',
                                  async () => {
                                    const x = await patch<User>(`/api/users/${u.id}`, { role: e.target.value });
                                    setTeam(t => t!.map(y => (y.id === x.id ? x : y)));
                                  },
                                  'Ruolo aggiornato',
                                )
                              }
                            >
                              {(Object.keys(ROLE_LABEL) as Role[]).map(r => (
                                <option key={r} value={r}>
                                  {ROLE_LABEL[r]}
                                </option>
                              ))}
                            </select>
                            <select
                              aria-label={`Sede di ${u.name}`}
                              value={u.site}
                              onChange={e =>
                                run('user', async () => {
                                  const x = await patch<User>(`/api/users/${u.id}`, { site: e.target.value });
                                  setTeam(t => t!.map(y => (y.id === x.id ? x : y)));
                                })
                              }
                            >
                              {LOCATIONS.map(l => (
                                <option key={l}>{l}</option>
                              ))}
                            </select>
                          </div>
                          <div className="actionRow">
                            {u.id !== me.id &&
                              button(
                                u.active ? 'Disattiva' : 'Riattiva',
                                async () =>
                                  (!u.active || (await ask(`Disattivare ${u.name}? Non potrà più accedere finché non lo riattivi.`))) &&
                                  run(
                                    'user',
                                    async () => {
                                      const x = await patch<User>(`/api/users/${u.id}`, { active: !u.active });
                                      setTeam(t => t!.map(y => (y.id === x.id ? x : y)));
                                      refresh();
                                    },
                                    u.active ? 'Utente disattivato' : 'Utente riattivato',
                                  ),
                                true,
                              )}
                            {button(
                              u.title ? 'Cambia qualifica' : 'Aggiungi qualifica',
                              async () => {
                                const v = await ask(`Qualifica di ${u.name} (es. Interior Designer):`, true);
                                if (v !== null && v !== undefined)
                                  run(
                                    'user',
                                    async () => {
                                      const x = await patch<User>(`/api/users/${u.id}`, { title: v.trim() });
                                      setTeam(t => t!.map(y => (y.id === x.id ? x : y)));
                                      refresh();
                                    },
                                    'Qualifica aggiornata',
                                  );
                              },
                              true,
                            )}
                            {button(
                              'Cambia email',
                              async () => {
                                const v = (await ask(`Nuova email per ${u.name} (deve essere la sua casella Outlook aziendale):`, true))?.trim();
                                if (v && isEmail(v))
                                  run(
                                    'user',
                                    async () => {
                                      const x = await patch<User>(`/api/users/${u.id}`, { email: v });
                                      setTeam(t => t!.map(y => (y.id === x.id ? x : y)));
                                      refresh();
                                    },
                                    'Email aggiornata',
                                  );
                              },
                              true,
                            )}
                            {u.active &&
                              button(
                                <>
                                  <Link2 size={14} /> {u.pending ? 'Nuovo link di invito' : 'Link per nuova password'}
                                </>,
                                () => requestLink(u, false),
                                true,
                                false,
                                'link' + u.id,
                              )}
                          </div>
                        </div>
                      ))}
                    </section>
                  </div>
                </>
              )}
            </>
          )}
        </main>
        <footer className="footer">
          <span>© Peverelli Design · dal 1929</span>
          <span>myshowroom{data.config.demo ? ' · demo' : ''}</span>
        </footer>
      </div>
      {importMat && (
        <MaterialImport
          defaultBrand={product?.brand || ''}
          onClose={() => setImportMat(false)}
          onDone={cols => {
            setData(d => ({ ...d, materials: [...d.materials.filter(x => !cols.some(c => c.id === x.id)), ...cols] }));
            setImportMat(false);
            notify(`Campionario importato: ${cols.map(c => `${c.name} (${c.swatches.length})`).join(', ')}`);
          }}
        />
      )}
      {contact && (
        <ContactWizard
          me={me}
          clients={clients}
          initial={contact.initial}
          startAt={contact.startAt}
          notify={notify}
          onClose={() => setContact(null)}
          onOpenClient={id => {
            goto('Clienti');
            setOpenClientId(id);
          }}
          onSaved={c => {
            setData(d => ({ ...d, clients: d.clients.some(x => x.id === c.id) ? d.clients.map(x => (x.id === c.id ? c : x)) : [...d.clients, c] }));
            if (contact.select && !contact.initial) setClientId(c.id);
          }}
        />
      )}
      {showEmail && (
        <div className="modalBackdrop" onClick={() => setShowEmail(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Invia proposta" onClick={e => e.stopPropagation()}>
            <div className="modalHeader">
              <h2>Invia proposta</h2>
              <button className="iconBtn" aria-label="Chiudi" onClick={() => setShowEmail(false)}>
                <X />
              </button>
            </div>
            {sendResult ? (
              <>
                <div className="sentBox">
                  <span className="eyebrow">PROPOSTA {sendResult.quote.number}</span>
                  <p>
                    <strong>
                      {sendResult.email.status === 'sent'
                        ? `Inviata a ${sendResult.email.to}`
                        : sendResult.email.status === 'outbox'
                          ? 'Registrata ma non consegnata'
                          : 'Invio non riuscito'}
                    </strong>
                  </p>
                  <p className="hint">
                    {sendResult.email.status === 'sent'
                      ? `${sendResult.email.attachments.length} allegati: ${sendResult.email.attachments.map(a => a.fileName).join(', ')}`
                      : sendResult.email.status === 'outbox'
                        ? 'L’invio email non è configurato: scarica il PDF e invialo dalla tua casella.'
                        : sendResult.email.error}
                  </p>
                  {sendResult.skipped.length > 0 && (
                    <p className="hint">Non allegati perché troppo grandi (inseriti come nota): {sendResult.skipped.join(', ')}</p>
                  )}
                </div>
                <div className="actionRow">
                  {sendResult.quote.pdfFileId &&
                    button(
                      <>
                        <Download size={15} /> Scarica PDF
                      </>,
                      () => openFile(sendResult.quote.pdfFileId!, `Proposta ${sendResult.quote.number}.pdf`),
                      true,
                    )}
                  {button('Chiudi', () => setShowEmail(false))}
                </div>
              </>
            ) : (
              <>
                {field('Cliente', clientSelect)}
                {field('Email destinatario', <input type="email" value={mailTo} onChange={e => setMailTo(e.target.value)} />, true)}
                {field('Oggetto', <input value={subject} onChange={e => setSubject(e.target.value)} onBlur={() => patchQuote({ subject })} />)}
                {field('Messaggio', <textarea rows={7} value={body} onChange={e => setBody(e.target.value)} onBlur={() => patchQuote({ body })} />)}
                <label className="checkline">
                  <input
                    type="checkbox"
                    checked={showPrices}
                    onChange={e => {
                      setShowPrices(e.target.checked);
                      patchQuote({ showPrices: e.target.checked });
                    }}
                  />{' '}
                  Includi prezzi
                </label>
                <label className="checkline">
                  <input type="checkbox" checked={attachPdf} onChange={e => setAttachPdf(e.target.checked)} /> Allega preventivo PDF
                </label>
                {quoteDocs.length > 0 && (
                  <>
                    <div className="filterLabel">CATALOGHI DEI PRODOTTI SELEZIONATI</div>
                    {quoteDocs.map(d => (
                      <label className="checkline" key={d.id}>
                        <input
                          type="checkbox"
                          checked={attachDocs.includes(d.id)}
                          onChange={e => setAttachDocs(a => (e.target.checked ? [...a, d.id] : a.filter(x => x !== d.id)))}
                        />{' '}
                        {d.name} <small className="hint">{d.fileId ? formatSize(d.size) : 'link nel testo'}</small>
                      </label>
                    ))}
                  </>
                )}
                <div className="actionRow">
                  {button(
                    <>
                      <Send size={15} /> Invia email
                    </>,
                    sendQuote,
                    false,
                    !isEmail(mailTo) || !cart.length,
                    'send',
                  )}
                  {button(
                    'Apri nel client email',
                    () =>
                      (window.location.href = `mailto:${encodeURIComponent(mailTo)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(mailContent)}`),
                    true,
                    !isEmail(mailTo),
                  )}
                  {button('Copia testo', () => copy(mailContent), true)}
                </div>
                <p className="hint">
                  {data.config.mailMode !== 'outbox'
                    ? data.config.mailMode === 'microsoft'
                      ? `L’email parte dalla tua casella Outlook (${me.email}) con PDF e cataloghi in allegato e resta nella tua Posta inviata.`
                      : 'L’email parte dal server dello showroom con PDF e cataloghi in allegato; le risposte arrivano al tuo indirizzo.'
                    : 'Email non configurata: la proposta viene registrata e il PDF generato, ma l’email non parte. Scarica il PDF e invialo tu.'}
                </p>
              </>
            )}
          </div>
        </div>
      )}
      {editor && (
        <div className="modalBackdrop" onClick={() => setEditor(null)}>
          <div
            className="modal wide"
            role="dialog"
            aria-modal="true"
            aria-label={editor.id ? 'Modifica prodotto' : 'Nuovo prodotto'}
            onClick={e => e.stopPropagation()}
          >
            <div className="modalHeader">
              <h2>{editor.id ? 'Modifica prodotto' : 'Nuovo prodotto'}</h2>
              <button className="iconBtn" aria-label="Chiudi" onClick={() => setEditor(null)}>
                <X />
              </button>
            </div>
            <div className="inlineFields">
              {field('Brand', <input value={editor.brand} onChange={e => setEditor({ ...editor, brand: e.target.value })} />, true)}
              {field('Modello', <input value={editor.name} onChange={e => setEditor({ ...editor, name: e.target.value })} />, true)}
            </div>
            <div className="inlineFields">
              {field(
                'Categoria',
                select(editor.category, v => setEditor({ ...editor, category: v }), CATEGORIES),
              )}
              {field(
                'Stato',
                select(editor.status, v => setEditor({ ...editor, status: v }), STATUSES),
              )}
            </div>
            <div className="inlineFields">
              {field(
                'Sede',
                select(editor.location, v => setEditor({ ...editor, location: v }), LOCATIONS),
              )}
              {field(
                'Zona',
                <input value={editor.zone} onChange={e => setEditor({ ...editor, zone: e.target.value })} placeholder="Es. Living, Deposito A" />,
              )}
            </div>
            <div className="inlineFields">
              {field(
                'Dimensioni',
                <input value={editor.dims} onChange={e => setEditor({ ...editor, dims: e.target.value })} placeholder="L × P × H cm" />,
              )}
              {field(
                'Valuta',
                select(editor.currency, v => setEditor({ ...editor, currency: v as Currency }), ['CHF', 'EUR']),
              )}
            </div>
            {field(
              'Materiali (separati da virgola)',
              <input value={editor.materials} onChange={e => setEditor({ ...editor, materials: e.target.value })} />,
            )}
            {field(
              'Colori e finiture (separati da virgola)',
              <input value={editor.colors} onChange={e => setEditor({ ...editor, colors: e.target.value })} />,
            )}
            {field('Descrizione', <textarea value={editor.description} onChange={e => setEditor({ ...editor, description: e.target.value })} />)}
            <div className="filterLabel">COMPOSIZIONI</div>
            {editor.configs.map((c, i) => (
              <div className="configRow" key={i}>
                <input
                  aria-label="Nome composizione"
                  placeholder="Nome"
                  value={c.name}
                  onChange={e => setEditor({ ...editor, configs: editor.configs.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })}
                />
                <input
                  aria-label="Misure"
                  placeholder="Misure"
                  value={c.dims}
                  onChange={e => setEditor({ ...editor, configs: editor.configs.map((x, j) => (j === i ? { ...x, dims: e.target.value } : x)) })}
                />
                <input
                  aria-label="Prezzo di listino"
                  type="number"
                  placeholder="Listino"
                  value={c.listPrice}
                  onChange={e => setEditor({ ...editor, configs: editor.configs.map((x, j) => (j === i ? { ...x, listPrice: e.target.value } : x)) })}
                />
                <input
                  aria-label="Prezzo expo"
                  type="number"
                  placeholder="Prezzo expo"
                  value={c.price}
                  onChange={e => setEditor({ ...editor, configs: editor.configs.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)) })}
                />
                <button
                  className="iconBtn"
                  aria-label="Rimuovi composizione"
                  title="Rimuovi composizione"
                  disabled={editor.configs.length === 1}
                  onClick={() => setEditor({ ...editor, configs: editor.configs.filter((_, j) => j !== i) })}
                >
                  <X size={16} />
                </button>
              </div>
            ))}
            <button
              className="btn secondary"
              onClick={() => setEditor({ ...editor, configs: [...editor.configs, { name: '', dims: '', price: '', listPrice: '' }] })}
            >
              <Plus size={15} /> Aggiungi composizione
            </button>
            <p className="hint">
              Listino facoltativo. Il prezzo expo è quello usato nei preventivi: lascialo vuoto se da verificare (la composizione non potrà entrare
              nei preventivi).
            </p>
            {materials.length > 0 && (
              <>
                <div className="filterLabel">RIVESTIMENTI DAL CAMPIONARIO</div>
                <div className="chips">
                  {materials.map(c => (
                    <button
                      type="button"
                      key={c.id}
                      className={editor.materialCollectionIds.includes(c.id) ? 'chosen' : ''}
                      onClick={() =>
                        setEditor({
                          ...editor,
                          materialCollectionIds: editor.materialCollectionIds.includes(c.id)
                            ? editor.materialCollectionIds.filter(x => x !== c.id)
                            : [...editor.materialCollectionIds, c.id],
                        })
                      }
                    >
                      {c.brand} · {c.name}
                    </button>
                  ))}
                </div>
                <p className="hint">Nessuna selezionata = tutte le collezioni del marchio {editor.brand || ''}.</p>
              </>
            )}
            <div className="filterLabel">IMMAGINI · LA PRIMA È LA COPERTINA</div>
            <div className="thumbs editThumbs">
              {editor.images.map((src, i) => (
                <span key={src + i} className={i === 0 ? 'cover' : ''}>
                  <button
                    type="button"
                    className="coverBtn"
                    title={i === 0 ? 'Foto di copertina' : 'Imposta come copertina'}
                    onClick={() => setEditor({ ...editor, images: [src, ...editor.images.filter((_, j) => j !== i)] })}
                  >
                    <Img src={src} alt="" />
                  </button>
                  <button
                    className="iconBtn"
                    title="Rimuovi"
                    onClick={() => setEditor({ ...editor, images: editor.images.filter((_, j) => j !== i) })}
                  >
                    <X size={14} />
                  </button>
                </span>
              ))}
            </div>
            <div className="taskAdd">
              <input
                placeholder="https://… link immagine"
                onKeyDown={e => {
                  const v = (e.target as HTMLInputElement).value.trim();
                  if (e.key === 'Enter' && /^https:\/\//.test(v)) {
                    setEditor({ ...editor, images: [...editor.images, v] });
                    (e.target as HTMLInputElement).value = '';
                  }
                }}
              />
              <label className="btn secondary fileBtn">
                <Upload size={15} />
                {busy === 'img' ? 'Caricamento…' : 'Carica foto'}
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={e => {
                    uploadImages(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            <div className="actionRow">
              {button(
                'Salva prodotto',
                saveProduct,
                false,
                !editor.brand.trim() || !editor.name.trim() || editor.configs.some(c => !c.name.trim()),
                'product',
              )}
              {editor.id &&
                button(
                  <>
                    <Trash2 size={14} /> Elimina prodotto
                  </>,
                  deleteProduct,
                  true,
                )}
            </div>
          </div>
        </div>
      )}
      {pwd && (
        <div className="modalBackdrop" onClick={() => setPwd(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Cambia password" onClick={e => e.stopPropagation()}>
            <div className="modalHeader">
              <h2>Cambia password</h2>
              <button className="iconBtn" aria-label="Chiudi" onClick={() => setPwd(null)}>
                <X />
              </button>
            </div>
            {field(
              'Password attuale',
              <input
                type="password"
                autoComplete="current-password"
                value={pwd.current}
                onChange={e => setPwd({ ...pwd, current: e.target.value })}
              />,
            )}
            {field(
              'Nuova password (min. 10 caratteri)',
              <input type="password" autoComplete="new-password" value={pwd.next} onChange={e => setPwd({ ...pwd, next: e.target.value })} />,
            )}
            {button(
              'Aggiorna password',
              () =>
                run(
                  'pwd',
                  async () => {
                    await post('/api/auth/password', pwd);
                    setPwd(null);
                  },
                  'Password aggiornata',
                ),
              false,
              !pwd.current || pwd.next.length < 10,
              'pwd',
            )}
          </div>
        </div>
      )}
      {dialog && (
        <div className="modalBackdrop" onClick={() => closeDialog(null)}>
          <div className="modal dialog" role="alertdialog" onClick={e => e.stopPropagation()}>
            <p>{dialog.message}</p>
            {dialog.text !== undefined && <textarea readOnly rows={8} value={dialog.text} onFocus={e => e.target.select()} />}
            {dialog.input && (
              <input
                autoFocus
                type="text"
                value={dialogValue}
                onChange={e => setDialogValue(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') closeDialog(dialogValue);
                }}
              />
            )}
            <div className="actionRow">
              {dialog.text !== undefined ? (
                button('Chiudi', () => closeDialog(null))
              ) : (
                <>
                  {button('Conferma', () => closeDialog(dialog.input ? dialogValue : 'ok'), false, !!dialog.input && dialogValue.trim().length < 3)}
                  {button('Annulla', () => closeDialog(null), true)}
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {preview && (
        <div className="modalBackdrop" onClick={() => setPreview(null)}>
          <div className="modal wide pdfPreview" onClick={e => e.stopPropagation()}>
            <div className="modalHeader">
              <h2>{preview.name}</h2>
              <button className="iconBtn" aria-label="Chiudi" onClick={() => setPreview(null)}>
                <X />
              </button>
            </div>
            <PdfView url={preview.url} name={preview.name} />
            <p className="hint">Anteprima della demo. Nella versione server il PDF si apre e si scarica direttamente dal dispositivo.</p>
          </div>
        </div>
      )}
      {toast && (
        <div className={'toast' + (toast.error ? ' error' : '')} role={toast.error ? 'alert' : 'status'}>
          {toast.error ? <ShieldAlert size={16} aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
          <span>{toast.msg}</span>
        </div>
      )}
      <nav className="bottomNav" aria-label="Sezioni principali">
        {nav
          .filter(x => ['Home', 'Prodotti', 'Clienti', 'Preventivi', 'Agenda'].includes(x.page))
          .map(({ page: p, label, Icon }) => (
            <button key={p} className={page === p ? 'active' : ''} aria-current={page === p ? 'page' : undefined} onClick={() => goto(p)}>
              <span className="bnIcon">
                <Icon size={21} strokeWidth={page === p ? 1.9 : 1.5} />
                {p === 'Preventivi' && cart.length > 0 && <em>{cart.length}</em>}
              </span>
              <span>{label}</span>
            </button>
          ))}
      </nav>
    </div>
  );
}
function PdfView({ url, name }: { url: string; name: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const render = (window as { __MS_PDF_RENDER__?: (u: string, el: HTMLElement) => Promise<void> }).__MS_PDF_RENDER__;
  const [err, setErr] = useState(false);
  useEffect(() => {
    if (render && ref.current)
      render(url, ref.current).catch(e => {
        console.error('[pdf]', e?.message || e);
        setErr(true);
      });
  }, [url]);
  return render && !err ? (
    <div className="pdfPages" ref={ref}>
      <p className="hint">Caricamento anteprima…</p>
    </div>
  ) : (
    <iframe title={name} src={url} />
  );
}
function location_origin() {
  return window.location.origin;
}
export type { Config };
