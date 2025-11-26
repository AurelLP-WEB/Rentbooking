import express from 'express';
import Stripe from 'stripe';

const router = express.Router();
const stripe = new Stripe('SK_TEST_KEY'); // înlocuiește cu cheia ta reală Stripe

router.post('/create-payment-intent', async (req, res) => {
    try {
        const { amount, customerId } = req.body;

        if (!customerId) {
            return res.status(400).json({ error: 'Missing customerId' });
        }

        const paymentIntent = await stripe.paymentIntents.create({
            amount,
            currency: 'ron',
            customer: customerId,
            automatic_payment_methods: { enabled: true },
        });

        res.send({ clientSecret: paymentIntent.client_secret });

    } catch (error) {
        console.error('Stripe error:', error.message);
        res.status(500).json({ error: error.message });
    }
});

export default router;
