const nodeMailer = require('nodemailer')

const transporter = nodeMailer.createTransport({
    service: 'gmail',
    auth: {
        type: 'OAuth2',
        user: process.env.EMAIL_USER,
        clientId: process.env.CLIENT_ID,
        clientSecret: process.env.CLIENT_SECRET,
        refreshToken: process.env.REFRESH_TOKEN
    }
})

transporter.verify((error, success) => {
    if(error) {
        console.log('Error connecting to Email Server', error)
    } else {
        console.log('Email server is already ready to send message')
    }
})


const sendMail = async (to, subject, text, html) => {
    try {
        const info = await transporter.sendMail({
            from: `"Backend Ledger" <${process.env.EMAIL_USER}`,
            to,
            subject,
            text,
            html
        })
        console.log(`Message sent success: ${info.messageId}`)
    } catch(error) {
        console.log('Error sending email', error)
    }
}

async function sendRegisterEmail(userEmail, name) {
    const subject = '🎉 Welcome to Backend-Ledger!'
    const text = `Thanks ${name} for registering at Backend-Ledger`

    const html = `
    <div style="font-family: Arial, sans-serif; background-color: #f9f9f9; padding: 20px; border-radius: 8px;">
        <div style="background-color: #4CAF50; color: white; padding: 15px; border-radius: 6px 6px 0 0; text-align: center;">
        <h2>Welcome to Backend-Ledger 🎉</h2>
        </div>
        <div style="padding: 20px; color: #333;">
        <p style="font-size: 16px;">Hello <strong>${name}</strong>,</p>
        <p style="font-size: 15px; line-height: 1.6;">
            Thank you for registering at <strong>Backend-Ledger</strong>. We’re excited to have you on board!
        </p>
        <p style="font-size: 15px; line-height: 1.6;">
            Explore powerful backend tools, manage your projects seamlessly, and stay ahead with our platform.
        </p>
        </div>
        <div style="margin-top: 20px; font-size: 12px; color: #777; text-align: center;">
        <p>© 2026 Backend-Ledger. All rights reserved.</p>
        </div>
    </div>
    `
    await sendMail(userEmail, subject, text, html)
}

async function sendTransactionSuccessEmail(userEmail, name, amount, toAccount) {
    const subject = '✅ Transaction Successful - Backend-Ledger'
    const text = `Hello ${name}, your transaction of ₹${amount} was successful.`

    const html = `
    <div style="font-family: Arial, sans-serif; background-color: #f0fff4; padding: 20px; border-radius: 8px;">
        <div style="background-color: #28a745; color: white; padding: 15px; border-radius: 6px 6px 0 0; text-align: center;">
            <h2>Transaction Successful ✅</h2>
        </div>
        <div style="padding: 20px; color: #333;">
            <p style="font-size: 16px;">Hello <strong>${name}</strong>,</p>
            <p style="font-size: 15px; line-height: 1.6;">
                Your transaction of <strong>₹${amount}</strong> has been successfully processed.
            </p>
            <p style="font-size: 15px; line-height: 1.6;">
                To Account: <strong>${toAccount}</strong>
            </p>
            <p style="font-size: 15px; line-height: 1.6;">
                Thank you for using <strong>Backend-Ledger</strong>.
            </p>
        </div>
        <div style="margin-top: 20px; font-size: 12px; color: #777; text-align: center;">
            <p>© 2026 Backend-Ledger. All rights reserved.</p>
        </div>
    </div>
    `

    await sendMail(userEmail, subject, text, html)
}

async function sendTransactionFailEmail(userEmail, name, amount, toAccount) {
    const subject = '❌ Transaction Failed - Backend-Ledger'
    const text = `Hello ${name}, your transaction of ₹${amount} failed. Please try again.`

    const html = ` 
    <div style="font-family: Arial, sans-serif; background-color: #fff5f5; padding: 20px; border-radius: 8px;">
        <div style="background-color: #dc3545; color: white; padding: 15px; border-radius: 6px 6px 0 0; text-align: center;">
            <h2>Transaction Failed ❌</h2>
        </div>
        <div style="padding: 20px; color: #333;">
            <p style="font-size: 16px;">Hello <strong>${name}</strong>,</p>
            <p style="font-size: 15px; line-height: 1.6;">
                Unfortunately, your transaction of <strong>₹${amount}</strong> could not be processed.
            </p>
            <p style="font-size: 15px; line-height: 1.6;">
                To Account: <strong>${toAccount}</strong>
            </p>
            <p style="font-size: 15px; line-height: 1.6;">
                Please try again or contact support if the issue persists.
            </p>
        </div>
        <div style="margin-top: 20px; font-size: 12px; color: #777; text-align: center;">
            <p>© 2026 Backend-Ledger. All rights reserved.</p>
        </div>
    </div>
    `

    await sendMail(userEmail, subject, text, html)
}


module.exports = {sendRegisterEmail, sendTransactionSuccessEmail, sendTransactionFailEmail}