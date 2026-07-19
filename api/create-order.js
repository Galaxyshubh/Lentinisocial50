import { Cashfree, CFEnvironment } from "cashfree-pg";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const { amount, customerName, customerPhone, orderId, returnUrl } = req.body;
    const cashfree = new Cashfree(
      process.env.CASHFREE_ENV === "production" ? CFEnvironment.PRODUCTION : CFEnvironment.SANDBOX,
      process.env.CASHFREE_APP_ID,
      process.env.CASHFREE_SECRET_KEY
    );
    const request = {
      order_id: orderId,
      order_amount: String(amount),
      order_currency: "INR",
      customer_details: {
        customer_id: String(customerPhone).replace(/\D/g, ""),
        customer_name: customerName,
        customer_email: "guest@lentinisocial50.com",
        customer_phone: String(customerPhone),
      },
      order_meta: { return_url: returnUrl },
    };
    const response = await cashfree.PGCreateOrder(request);
    res.status(200).json({ payment_session_id: response.data.payment_session_id });
  } catch (e) {
    res.status(400).json({ error: e.response ? e.response.data : e.message });
  }
}
