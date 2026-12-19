# Trial-end reminder

Source of truth: `sendTrialEndingEmail` in `src/lib/email.ts` (inline HTML, same layout as the other mail in that file). Stripe `customer.subscription.trial_will_end` is the clock (about 3 days before the trial ends). Resend only delivers. This file is the review copy. It does not send mail.

The email does not name a day count. Cancel anytime from Settings, which opens Stripe billing.

## Monthly

Subject: Your free week ends soon

```text
Hi Alex,

We said we'd email before it ends.

Your free week ends on October 4, 2026. After that, Monthly ($19/mo) continues. Cancel anytime before then and you won't be charged. To keep training, you do not need to do anything.

Manage billing: https://sfy-coach.vercel.app/settings

Stronger. Faster. Younger.
```

```html
<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px">
    <div style="font-weight:800;font-size:15px;letter-spacing:.02em;color:#0a3320;margin-bottom:16px">STRONGER. FASTER. YOUNGER.</div>
    
    <h2 style="margin:0 0 8px;color:#0a3320">Your free week ends soon</h2>
    <p style="color:#333;line-height:1.5">Hi Alex,</p>
    <p style="color:#333;line-height:1.5">We said we'd email before it ends.</p>
    <p style="color:#333;line-height:1.5">Your free week ends on October 4, 2026. After that, Monthly ($19/mo) continues. Cancel anytime before then and you won't be charged. To keep training, you do not need to do anything.</p>
    <a href="https://sfy-coach.vercel.app/settings" style="display:inline-block;background:#0a3320;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px;margin:8px 0">Manage billing</a>
    <hr style="border:none;border-top:1px solid #eee;margin:24px 0"/>
    <p style="font-size:12px;color:#999;margin:0">Root Force Personal Training LLC · <a href="https://sfy-coach.vercel.app" style="color:#999">sfy-coach</a></p>
  </div>
```

## Annual

Subject: Your free week ends soon

```text
Hi Alex,

We said we'd email before it ends.

Your free week ends on October 4, 2026. After that, Annual ($159/yr) continues. Cancel anytime before then and you won't be charged. To keep training, you do not need to do anything.

Manage billing: https://sfy-coach.vercel.app/settings

Stronger. Faster. Younger.
```

```html
<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px">
    <div style="font-weight:800;font-size:15px;letter-spacing:.02em;color:#0a3320;margin-bottom:16px">STRONGER. FASTER. YOUNGER.</div>
    
    <h2 style="margin:0 0 8px;color:#0a3320">Your free week ends soon</h2>
    <p style="color:#333;line-height:1.5">Hi Alex,</p>
    <p style="color:#333;line-height:1.5">We said we'd email before it ends.</p>
    <p style="color:#333;line-height:1.5">Your free week ends on October 4, 2026. After that, Annual ($159/yr) continues. Cancel anytime before then and you won't be charged. To keep training, you do not need to do anything.</p>
    <a href="https://sfy-coach.vercel.app/settings" style="display:inline-block;background:#0a3320;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px;margin:8px 0">Manage billing</a>
    <hr style="border:none;border-top:1px solid #eee;margin:24px 0"/>
    <p style="font-size:12px;color:#999;margin:0">Root Force Personal Training LLC · <a href="https://sfy-coach.vercel.app" style="color:#999">sfy-coach</a></p>
  </div>
```
