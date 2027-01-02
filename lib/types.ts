import type { Hours } from './hours';
export type Role = 'customer' | 'provider' | 'courier' | 'admin' | 'supervisor';
/** the key of a service (restaurant, pharmacy... or one the owner added). */
export type ProviderType = string;
/** how a service works: basket / written request / appointments / products + requests. */
export type ServiceTemplate = 'cart' | 'request' | 'booking' | 'maker' | 'lab';
export interface ServiceDef {
  key: string; label: string; single: string; emoji: string; template: ServiceTemplate | 'errand'; order: number;
  size: 'small' | 'medium' | 'large'; tagline?: string; active: boolean; showHome: boolean; canProducts: boolean; builtin: boolean;
}
export type AccountStatus = 'active' | 'pending' | 'rejected' | 'suspended';

export interface User {
  premiumUntil?: number; // "أبيس بريميم": until when the subscription lasts (ms); 0 / missing = none
  id: string;
  name: string;
  phone: string;
  phone2?: string; // optional second number (no code confirmation)
  pass: string;
  role: Role;
  address: string;
  status: AccountStatus;
  createdAt: number;
  // courier
  vehicle?: string;
  available?: boolean;
  availableSince?: number;
  // delivery area: the customer's area, or the courier's current area
  regionId?: string | null;
  homeLat?: number; // the customer's saved spot
  homeLng?: number;
  // owner's label on a customer account (only the owner's app receives these)
  accountFlag?: string;
  flagNote?: string;
  // supervisor: the areas (region ids) whose orders he runs
  supRegions?: string[];
  // supervisor: the owner allowed him to work the support chat
  supportChat?: boolean;
  // manager: an owner-created staff account that runs as admin inside these permissions (see backend/src/managers.js)
  manager?: boolean;
  mgrPerms?: string[];
  baseRole?: Role; // a shop owner using the app as a customer: role = 'customer', baseRole = 'provider'
  supervisor?: boolean; // a supervisor the owner gave permission switches: role reads as admin, this keeps him in the supervisors list
}

export interface Ad {
  id: string;
  title: string;
  link: string;
  active: boolean;
  sortOrder: number;
  v: number; // changes when the picture changes (so the browser fetches the new one)
}

export interface Region {
  id: string;
  name: string;
  deliveryFee: number;
  active: boolean;
  /** temporary closing (switch "regionClose"): customers of the area cannot send delivery orders and read the message */
  closed?: boolean;
  closedMessage?: string;
  closedUntil?: number | null;
  /** owner only: what is stored (also while the switch is off) */
  closedRaw?: boolean;
  closedText?: string;
  closedUntilRaw?: number | null;
}

export interface Provider {
  id: string;
  ownerId: string;
  parentId?: string; // a lab that belongs to a clinic: the clinic's id
  type: ProviderType;
  name: string;
  desc: string;
  address: string;
  phone: string;
  emoji: string;
  rating: number;
  ratingCount?: number; // how many customers rated this place
  eta: string;
  deliveryFee: number;
  status: AccountStatus;
  open: boolean;
  specialty?: string;
  logoV?: number; // 0 / missing = no logo; changes whenever the logo changes
  coverV?: number; // 0 / missing = no cover picture (the owner uploads it); changes whenever it changes
  regionId?: string; // the area the place registered in (its owner's area)
  regionName?: string; // the customer's area
  providerRegionName?: string; // the shop's area (courier: from area X to area Y)
  featured?: boolean; // the owner put it in the customers' "الأعلى تقييماً" row
  orderMode?: '' | 'cart' | 'request' | 'menu'; // how this one place takes orders when the owner overrides its section (empty = by section)
  menuCount?: number;
  chatOff?: boolean;
  pinRank?: number | null; // 1 = first in its list (the owner pinned it)
  bookMode?: 'customer' | 'clinic'; // pages of its picture menu
  lat?: number; // the shop's spot on the map
  lng?: number;
  createdAt: number;
}

export interface Product {
  id: string;
  providerId: string;
  kind: 'item' | 'doctor';
  name: string;
  price: number;
  emoji: string;
  category: string;
  desc: string;
  available: boolean;
  slots?: string[];
  imageV?: number; // 0 / missing = no picture
  sizes?: { label: string; price: number | null }[]; // the shop's sizes: the customer picks one and its price replaces the base price
  options?: { label: string; price: number }[]; // extras the customer may tick, each with its extra price
  oldPrice?: number; // normal price while an offer lowers `price` (customers only)
  offer?: { id: string; title: string; percent: number; color: string; endsAt: number | null };
}

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'ready'
  | 'picked_up'
  | 'on_the_way'
  | 'arrived'
  | 'delivered'
  | 'rejected'
  | 'cancelled'
  | 'quoted'
  | 'unavailable';

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  qty: number;
  emoji: string;
  size?: string; // the size picked (it is also inside `name`, so every screen shows it)
  opts?: string[]; // the extra choices picked
}

export interface Order {
  premium?: boolean; // the customer is a subscriber and the owner's priority switch is on: first in line for couriers, with a PRO mark
  courierFee?: number; // free delivery for a subscriber: what the courier still earns (the customer pays nothing)
  hasVoice?: boolean; // the customer sent a voice message with the order
  voiceSecs?: number;
  pool?: { size: number; fullFee: number; share: number }; // "شير اللقمة": the delivery trip shared with neighbours
  scheduledFor?: number; // delivery time the customer asked for (ms), when it is a scheduled order
  staffHandled?: boolean; // a supervisor took the order over (the shop left it stuck)
  cancelledBy?: string; // who cancelled it: customer / provider / admin / supervisor
  staffDismissed?: boolean; // the owner marked this refused/stuck order as handled
  privacyMasked?: boolean; // the customer's data was hidden from this shop/courier after delivery
  autoPending?: boolean; // the owner's auto-assign gave it to this courier and he has not opened it yet (the app opens it for him)
  market?: boolean; marketBase?: number; // a «طلبات ماركت» order: the products that already have a price are the minimum the courier can write
  vehicleAlert?: boolean; // nobody took this means' order for 3 minutes: the supervisor was told
  vehicleChange?: { to: string; fee: number; from: string }; // the staff proposed another means: the customer decides
  vehicle?: string; // the delivery means the customer chose (only a courier with this means can take the order)
  feeByCourier?: boolean; feeState?: 'open' | 'proposed' | 'approved'; // "the courier decides the delivery price": waiting for his price / waiting for the customer / agreed
  errandQuote?: 'open' | 'quoted' | 'approved'; // «اطلب إيه نجيبهولك»: waiting for the courier's price / waiting for the customer / agreed
  id: string;
  number: number;
  groupId: string;
  invoiceId: string;
  customerId: string;
  customerName: string;
  phone: string;
  phone2?: string;
  address: string;
  notes: string;
  providerId: string;
  providerName: string;
  providerType: ProviderType | 'custom';
  providerOwnerId: string;
  items: OrderItem[];
  customText?: string;
  request?: { text: string; hasImage?: boolean }; // the photo is fetched separately (see orderImage)
  regionId?: string;
  regionName?: string;
  subtotal: number;
  discount?: number; // taken off by a discount code
  couponCode?: string;
  giftCode?: string; // a gift code the owner gave with a cancellation (customer/admin only)
  deliveryFee: number;
  total: number;
  status: OrderStatus;
  courierId?: string;
  courierName?: string;
  courierPhone?: string;
  courierVehicle?: string;
  rejectReason?: string;
  customerFlag?: string; // the owner's label on the customer (shops and couriers only): trusted / watch / fraud
  customerFlagNote?: string;
  readyDate?: string; // maker orders: the day (YYYY-MM-DD) and hour (HH:mm) the order will be ready
  readyTime?: string;
  createdAt: number;
  updatedAt: number;
  history: { status: OrderStatus; at: number }[];
}

export type ApptStatus = 'pending' | 'confirmed' | 'rejected' | 'completed' | 'cancelled';

/** a medical-lab case (stored as an appointment): request -> the lab sets day + price -> the customer confirms -> visit -> report */
export interface LabInfo { stage: 'new' | 'quoted' | 'confirmed' | 'visited' | 'done' | 'rejected' | 'cancelled'; reason: string; hasRx: boolean; hasReport: boolean; reportName: string; note: string }

export interface Appointment {
  lab?: LabInfo;
  clinicSet?: { stage: 'awaiting' | 'proposed' | 'accepted' };
  customerFlag?: string;
  customerFlagNote?: string;
  id: string;
  number: number;
  customerId: string;
  patientName: string;
  phone: string;
  providerId: string;
  clinicName: string;
  clinicOwnerId: string;
  clinicAddress: string;
  doctorId: string;
  doctorName: string;
  specialty: string;
  date: string; // yyyy-mm-dd
  time: string;
  fee: number;
  notes: string;
  status: ApptStatus;
  invoiceId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface InvoicePart {
  orderId: string;
  providerId: string;
  providerName: string;
  providerType: ProviderType | 'custom';
  items: OrderItem[];
  customText?: string;
  requestText?: string; // what the customer wrote when the shop priced a free-text request
  readyDate?: string;
  readyTime?: string;
  subtotal: number;
  discount?: number;
  couponCode?: string;
  deliveryFee: number;
}

export interface Invoice {
  id: string;
  number: string;
  kind: 'delivery' | 'booking';
  customerId: string;
  customerName: string;
  phone: string;
  address: string;
  createdAt: number;
  parts: InvoicePart[];
  total: number;
  unavailable?: boolean; // the shop could not supply the requested items
  note?: string;
  // booking
  appointmentId?: string;
  ownerId?: string;
  clinicName?: string;
  doctorName?: string;
  specialty?: string;
  date?: string;
  time?: string;
  fee?: number;
}

export interface Message {
  id: string;
  orderId: string;
  senderId: string;
  senderName: string;
  senderRole: Role | 'system';
  text: string;
  createdAt: number;
}

export interface Settings {
  appEnabled: boolean;
  maintenanceMessage: string;
  announcement: string;
  autoAssign: boolean;
  supportPhone: string;
  supportPhones?: string[]; // the owner's WhatsApp support lines (the first is supportPhone)
  supportLines?: { name: string; phone: string }[]; // each line with the name shown next to it
  supportName: string;
  loginImageV?: number; // 0 / missing = the original picture
  appIconV?: number; // 0 / missing = the built-in icon
  homeBlocks?: HomeBlock[];
  homeLayout?: { order?: string[]; hidden?: string[]; mode?: 'grid' | 'row'; svc?: Record<string, { shape: 'tile' | 'rect' | 'wide' | 'round' | 'text' }> }; // the owner's design of the customer home
  mascot?: { enabled: boolean; mode?: 'dock' | 'band' | 'float'; place?: 'home' | 'all'; greeting: string; size: number; posX: number; posY: number; speed: 'slow' | 'normal' | 'fast'; lines: string[]; tips: Record<string, string>; moves?: boolean; night?: boolean; snow?: 'off' | 'light' | 'medium' | 'heavy'; placement?: 'header' | 'edge' | 'row' | 'dock'; frame?: 'none' | 'disc' | 'ring' }; // the customer's character: on/off, the word before his name, size, its spot (percent of the screen), walking speed, the lines it says, the hint of each screen
  premium?: PremiumPublic | null; // what the customer needs to see about "أبيس بريميم" (null / off = hidden everywhere) // the owner's lists of shops and banners shown in the new home
  homeCoverV?: number; // the owner's one fixed cover picture behind the home header (0 = none)
  catIconV?: Record<string, number>; // the owner's picture for each service icon on the home screen (type -> version)
  apkUrl?: string; // download link of the Android app
  update?: { version: string; message: string; required: boolean }; // a newer app version the owner announced
  welcomeLogoV?: number; // 0 / missing = the built-in logo on the first screen
  credits?: Credits | null; // the developer lines at the bottom of the first screen (null = the defaults)
  hours?: Hours; // opening hours (Cairo time); outside them customers see the closed screen
  delivery?: { mode: 'region' | 'km' | 'courier'; perKm: number; min: number; max: number; factor: number; courierMin?: number; courierMax?: number; vehiclesOn?: boolean }; // delivery price by area or by kilometre
  map?: { enabled: boolean; required: boolean }; // owner switch: maps + live location, and whether a delivery pin is required
  theme?: string; // colour theme picked by the owner
  homeTheme?: string;
  banners?: { id: string; slot: 'hero' | 'makers'; title: string; sub: string; btn?: string; active: boolean; screens: string[]; v: number }[];
  homeTexts?: { chips?: { id: string; label: string; on: boolean; sort: number }[]; svc?: Record<string, string>; badges?: Record<string, string> } | null;
  occasion?: { id: string; on: boolean; from: string; to: string; greeting: string; promo: string } | null;
  panels?: { courier: string; provider: string } | null;
  screens?: { header?: string; icons?: string; per?: Record<string, string>; cards?: string; cardsPer?: Record<string, string> } | null; // the shape the owner picked for the screens // the shape of the courier's and the shop's order lists // a seasonal look (رأس السنة / رمضان / العيد / عيد أطلب أبيس): by hand or between two dates // the customer home design the owner picked (see components/HomeThemes.tsx); empty = the current home
  features?: Record<string, boolean>; // the owner's feature switches
  privacy?: { on: boolean; minutes: number }; // shops/couriers lose the customer's data this long after delivery
  ui?: { phone: number; desktop: number }; // interface size picked by the owner (1 = original)
  tzOffsetMin?: number; // Cairo's offset from UTC when the settings were fetched (120 or 180)
}
export interface Credits { a: string; b: string; c: string; d: string }

export interface DB {
  rev: number;
  seq: number;
  users: User[];
  providers: Provider[];
  products: Product[];
  regions: Region[];
  routeVehiclePrices?: Record<string, number>; // "shopAreaId:customerAreaId:means" -> delivery price of that means
  routePrices?: Record<string, number>; // "shopAreaId:customerAreaId" -> delivery price
  services?: ServiceDef[]; // the services the owner arranged (name, order, size, on/off)
  ads?: Ad[];
  couriersOnline?: number; // couriers who are switched on right now (the server counts them)
  bookedSlots: { doctorId: string; date: string; time: string }[];
  orders: Order[];
  appointments: Appointment[];
  invoices: Invoice[];
  messages: Message[];
  settings: Settings;
}

export interface CartLine {
  productId: string;
  qty: number;
  size?: string; // the size the customer picked (a product with sizes)
  opts?: string[]; // the extra choices he ticked
}

/** A block of the new home arranged by the owner: a list of shops picked by hand, or a banner (picture + optional link). */
export type HomeBlock = { id: string; type: 'list' | 'banner'; title: string; providerIds: string[]; link: string; active: boolean; imgV: number };

/** The public side of "أبيس بريميم": price, the benefits the owner switched on, and how to pay. */
export type PremiumPublic = { on: boolean; price: number; days: number; transfer: string; promo: string; lines: string[]; discountPct: number; freeAbove: number | null; offers: boolean; priority: boolean };
