export type AccountStatus = 'payment_required' | 'active' | 'suspended';
export type PaymentStatus = 'unpaid' | 'pending' | 'failed' | 'verified';
export type BookingStatus = 'requested' | 'confirmed' | 'completed' | 'cancelled';

export interface Devotee { id: string; name: string; phone: string; accountStatus: 'active' | 'suspended'; statusReason: string; createdAt: Date | null }
export interface Purohit {
  id: string; name: string; phone: string; city: string; serviceLocations: string[]; languages: string[];
  experienceYears: number; serviceIds: string[]; bio: string; pricing: Record<string, number>;
  accountStatus: AccountStatus; paymentStatus: PaymentStatus; statusReason: string; createdAt: Date | null; paymentVerifiedAt: Date | null;
}
export interface Booking {
  id: string; userId: string; purohitId: string; serviceId: string; dateISO: string; status: BookingStatus;
  customerName: string; purohitName: string; createdAt: Date | null;
  /** Booking fee (Rs.): held = waiting for the purohit, kept = accepted, refunded = returned to the devotee's wallet. '' on old bookings. */
  bookingFee: number; feeStatus: '' | 'held' | 'kept' | 'refunded'; feeSource: string;
}
export interface Payment { id: string; uid: string; amount: number; currency: string; status: string; createdAt: Date | null; verifiedAt: Date | null }

/** Every pooja (sub-category) the apps offer: id -> name. Keep in step with the user app's src/constants/categories.ts. */
export const SERVICES: Record<string, string> = {
  'satyanarayan-puja': 'All Vrathams',
  'griha-pravesh': 'House Warming (Gruhapravesham)',
  'bhoomi-pooja': 'Bhoomi Pooja',
  'wedding-rituals': 'Vivaham (Wedding)',
  'ganesh-puja': 'Ganesh Pooja',
  'naming-ceremony': 'Namakaranam (Naming Ceremony)',
  'rudrabhishekam': 'Rudrabhishekam',
  'homam-havan': 'Homam & Havan',
  'office-opening': 'Office Opening Pooja',
  'shop-opening': 'Shop Opening Pooja',
  'business-homam': 'Business Homam',
  'ayudha-pooja': 'Ayudha Pooja',
  'durga-pooja': 'Durga Pooja',
  'chandi-homam': 'Chandi Homam',
  'devi-navaratri': 'Devi Navaratri Pooja',
  'lalitha-pooja': 'Lalitha Sahasranama Pooja',
  'last-rites': 'Last Rites (Antyeshti)',
  'pinda-karma': 'Pinda Karma',
  'masikam': 'Masikam (Monthly)',
  'abdikam': 'Abdikam (Yearly)',
  'shraddha-rituals': 'Shraddha & Tarpanam',
  'navagraha-shanthi': 'Navagraha Shanthi',
  'rahu-ketu-shanthi': 'Rahu Ketu Shanthi',
  'dosha-nivarana': 'Dosha Nivarana',
  'mrityunjaya-homam': 'Mrityunjaya Homam',
  'car-pooja': 'Car Pooja',
  'bike-pooja': 'Bike Pooja',
  'heavy-vehicle-pooja': 'Heavy Vehicle Pooja',
  'vasthu-purusha-pooja': 'Vasthu Purusha Pooja',
  'griha-dosha-nivarana': 'Griha Dosha Nivarana',
  'vasthu-homam': 'Vasthu Homam',
};

export type TicketStatus = 'open' | 'answered' | 'closed';
export interface Ticket {
  id: string; userId: string; role: 'user' | 'purohit'; name: string; category: string; subject: string; description: string;
  status: TicketStatus; hasAttachment: boolean; reopenCount: number; satisfied: boolean; createdAt: Date | null; updatedAt: Date | null; closedAt: Date | null;
}
export interface TicketReply { id: string; authorId: string; authorRole: string; kind: string; text: string; createdAt: Date | null }
export const TICKET_CATEGORIES: Record<string, string> = {
  booking: 'Booking problem', payment: 'Payment issue', account: 'Account / login', purohit: 'About a purohit or devotee', app: 'App not working', other: 'Something else',
};

export type OrderStatus = 'placed' | 'accepted' | 'out_for_delivery' | 'delivered' | 'cancelled';
export interface Merchant {
  id: string; name: string; phone: string; shopName: string; city: string; address: string; categoryIds: string[];
  accountStatus: AccountStatus; paymentStatus: PaymentStatus; statusReason: string; createdAt: Date | null; paymentVerifiedAt: Date | null;
}
export interface Order {
  id: string; userId: string; userName: string; merchantId: string; merchantName: string; city: string;
  itemCount: number; subtotal: number; deliveryFee: number; total: number;
  paymentMethod: 'cod' | 'online'; paymentStatus: string; orderStatus: OrderStatus; createdAt: Date | null;
}
export interface Wallet { id: string; balance: number }
export interface Product { id: string; merchantId: string; inStock: boolean }

export const SHOP_CATEGORIES: Record<string, string> = {
  samagri: 'Pooja samagri', flowers: 'Flowers', gifts: 'Gifts', incense: 'Incense', deepam: 'Deepam & lamps', idols: 'Idols', prasadam: 'Prasadam', kits: 'Pooja kits',
};
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = { placed: 'Placed', accepted: 'Accepted', out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled' };
