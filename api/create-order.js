import { Cashfree, CFEnvironment } from "cashfree-pg";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const { amount, customerName, customerPhone, orderId, returnUrl } = req.body;

    Cashfree.XClientId = process.env.CASHFREE_APP_ID;
    Cashfree.XClientSecret = process.env.CASHFREE_SECRET_KEY;
    Cashfree.XEnvironment = process.env.CASHFREE_ENV === "production"
      ? CFEnvironment.PRODUCTION
      : CFEnvironment.SANDBOX;

    const request = {
      order_id: String(orderId) + "_" + String(Date.now()),
      order_amount: Number(amount),
      order_currency: "INR",
      customer_details: {
        customer_id: String(customerPhone).replace(/\D/g, "") || "guest_id",
        customer_name: customerName || "Cafe Guest",
        customer_email: "guest@lentinisocial50.com",
        customer_phone: String(customerPhone),
      },
      order_meta: { return_url: returnUrl },
    };

        const response = await Cashfree.PGCreateOrder("2023-08-01", request);

    if (!response.data || !response.data.payment_session_id) {
      return res.status(400).json({ error: "Failed to generate payment session ID" });
    }

    res.status(200).json({ 
      payment_session_id: response.data.payment_session_id,
      cf_order_id: request.order_id 
    });

  } catch (e) {
    res.status(400).json({ error: e.response ? e.response.data : e.message });
  }
}
