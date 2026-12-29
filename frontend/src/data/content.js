const b = (en, bn) => ({ en, bn });

export const orderStatuses = {
  pending: b("New", "নতুন"),
  confirmed: b("Confirmed", "নিশ্চিত"),
  processing: b("Processing", "প্রস্তুত হচ্ছে"),
  ready: b("Ready to send", "পাঠানোর জন্য প্রস্তুত"),
  shipped: b("Shipped", "পাঠানো হয়েছে"),
  delivered: b("Delivered", "ডেলিভারি সম্পন্ন"),
  pickup: b("Ready for pickup", "সংগ্রহের জন্য প্রস্তুত"),
  completed: b("Picked up", "সংগ্রহ করা হয়েছে"),
  cancelled: b("Cancelled", "বাতিল"),
  return_requested: b("Return requested", "রিটার্নের অনুরোধ"),
  returned: b("Returned", "ফেরত এসেছে"),
};
const flows = {
  delivery: ["pending", "confirmed", "processing", "ready", "shipped", "delivered"],
  pickup: ["pending", "confirmed", "processing", "pickup", "completed"],
};
export const orderFlow = (order) => flows[order.fulfilment ?? "delivery"];

/** The only moves an order may make. Stock already sent out can come back only through a return. */
export function nextStatuses(order) {
  const flow = orderFlow(order);
  const end = flow.at(-1);
  if (order.status === "return_requested") return ["returned", end];
  if (order.status === end) return ["return_requested"];
  const i = flow.indexOf(order.status);
  if (i < 0) return []; // cancelled and returned orders are finished
  const next = flow[i + 1];
  return order.status === "shipped" ? [next] : [next, "cancelled"];
}
/** These need a written reason and the permission `order.cancel`. */
export const reasonNeeded = ["cancelled", "return_requested", "returned"];
export const isOpen = (o) => ["pending", "confirmed", "processing", "ready", "pickup"].includes(o.status);
export const counts = (o) => !["cancelled", "returned"].includes(o.status);

export const paymentStatuses = {
  unpaid: b("Not paid yet", "এখনও পরিশোধ হয়নি"),
  partial: b("Partly paid", "আংশিক পরিশোধিত"),
  paid: b("Paid", "পরিশোধিত"),
  partially_refunded: b("Partly refunded", "আংশিক ফেরত"),
  refunded: b("Refunded", "টাকা ফেরত দেওয়া হয়েছে"),
};
export const paymentMethods = {
  cod: b("Cash on delivery", "ক্যাশ অন ডেলিভারি"),
  online: b("SSLCommerz", "SSLCommerz"),
  emi: b("EMI", "কিস্তি (EMI)"),
};
/**
 * The ways to pay for a cart. SSLCommerz covers everything. A battery adds EMI and a request form in place of cash
 * on delivery, and those two need a cart that holds only batteries.
 */
export function waysToPay(settings, { hasBattery, onlyBattery }) {
  const ways = [
    settings.payCod && !hasBattery && "cod",
    settings.payOnline && "online",
    settings.payEmi && onlyBattery && "emi",
    onlyBattery && "request",
  ].filter(Boolean);
  return ways.length ? ways : ["cod"];
}
/** The EMI lengths set in the admin, as numbers. */
export const emiLengths = (settings) => [...new Set(String(settings.emiMonths).split(/[^\d]+/).map(Number).filter((n) => n > 0 && n <= 60))];
export const requestStatuses = {
  emi: ["submitted", "contacted", "documents pending", "sent to partner", "approved", "declined", "completed", "cancelled"],
  warranty: ["submitted", "under review", "approved", "rejected"],
  claim: ["submitted", "under review", "information requested", "approved", "in service", "resolved", "rejected", "closed"],
  enquiry: ["new", "contacted", "converted", "closed"],
};
export const statusBn = {
  submitted: "জমা হয়েছে",
  contacted: "যোগাযোগ হয়েছে",
  "documents pending": "কাগজপত্র বাকি",
  "sent to partner": "পার্টনারের কাছে",
  approved: "অনুমোদিত",
  declined: "নাকচ",
  "under review": "যাচাই চলছে",
  rejected: "নাকচ",
  "in service": "সার্ভিসে",
  resolved: "সমাধান হয়েছে",
  new: "নতুন",
  converted: "অর্ডার হয়েছে",
  closed: "বন্ধ",
  completed: "সম্পন্ন",
  cancelled: "বাতিল",
  "information requested": "আরও তথ্য দরকার",
};
