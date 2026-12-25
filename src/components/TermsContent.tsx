"use client";

import Link from "next/link";

export function TermsContent() {
  return (
    <div className="space-y-5 text-sm leading-7 text-slate-700 dark:text-slate-300">
      <p className="text-xs text-slate-500">Version 2026-12-25-v1 · Last updated December 25, 2026</p>
      <section>
        <h2 className="mb-2 text-base font-semibold text-slate-950 dark:text-white">1. Acceptance and eligibility</h2>
        <p>These Terms and Conditions apply when you access or use Forex Weaver, including through an invitation link. By selecting the acceptance box and creating an account, you confirm that you have read and agree to these terms and that you are legally able to enter into this agreement where you live. If you do not agree, do not continue with registration or use the service.</p>
      </section>
      <section>
        <h2 className="mb-2 text-base font-semibold text-slate-950 dark:text-white">2. What Forex Weaver provides</h2>
        <p>Forex Weaver provides software tools and information intended to support analysis and trading workflows. Features may include charts, market analysis, indicators, signals, account settings and, where expressly enabled, connections to third-party trading platforms. Features can change as the service is developed. An invitation grants only the account access stated in that invitation; it does not grant administrator rights or promise access to every feature.</p>
      </section>
      <section>
        <h2 className="mb-2 text-base font-semibold text-slate-950 dark:text-white">3. Demo and live trading</h2>
        <p>Demo access is intended for simulated trading and practice. Demo results are not actual trading results and may not reflect execution, liquidity, slippage or other conditions in a live market. Live trading or real-account connectivity is not included unless Forex Weaver expressly enables it and you separately satisfy the applicable requirements. Do not assume that a demo setting authorizes a real-money trade.</p>
      </section>
      <section>
        <h2 className="mb-2 text-base font-semibold text-slate-950 dark:text-white">4. Trading risk; no financial advice</h2>
        <p>Foreign exchange, CFDs and other leveraged or speculative products involve substantial risk and may result in the loss of some or all of your capital. You are responsible for your trading decisions, account settings, position sizes and risk controls. Forex Weaver is a software tool, not a broker, investment adviser or provider of personalized financial advice. Signals, analysis, indicators and automated features are not guarantees of future performance. Only trade money you can afford to lose and seek independent professional advice where appropriate.</p>
      </section>
      <section>
        <h2 className="mb-2 text-base font-semibold text-slate-950 dark:text-white">5. Your account and security</h2>
        <p>You must provide accurate registration information and keep your password, passkeys, authentication devices and recovery methods secure. You are responsible for activity carried out through your account, except where applicable law says otherwise. Do not share access or attempt to bypass role restrictions. Tell the service operator promptly if you believe your account or authentication method has been compromised.</p>
      </section>
      <section>
        <h2 className="mb-2 text-base font-semibold text-slate-950 dark:text-white">6. Acceptable use</h2>
        <p>You must not use the service unlawfully, interfere with its operation, probe or bypass security controls, upload malicious code, misuse another person's invitation, or attempt to access another user's account or data. You must not misrepresent Forex Weaver's analysis or results as guaranteed or as an offer of regulated financial services.</p>
      </section>
      <section>
        <h2 className="mb-2 text-base font-semibold text-slate-950 dark:text-white">7. Third-party services and availability</h2>
        <p>Forex Weaver may rely on internet access, brokers, trading platforms, hosting providers and other third parties. Their services are governed by their own terms and may be unavailable or change without notice. We do not guarantee uninterrupted, error-free or real-time service. You should independently verify important prices, orders and account information with your broker.</p>
      </section>
      <section>
        <h2 className="mb-2 text-base font-semibold text-slate-950 dark:text-white">8. Payments and additional features</h2>
        <p>Any paid service, live-trading access, referral reward or withdrawal feature will be subject to separate terms and details shown before that feature is activated. No payment, commission, profit or reward is promised by these general terms alone.</p>
      </section>
      <section>
        <h2 className="mb-2 text-base font-semibold text-slate-950 dark:text-white">9. Suspension and termination</h2>
        <p>Access may be restricted or suspended where reasonably necessary to protect users, the service, account security or legal compliance, or where these terms are breached. Where practical, we will provide notice and an opportunity to resolve the issue. Account closure and handling of personal information remain subject to applicable law and the service's data-handling practices.</p>
      </section>
      <section>
        <h2 className="mb-2 text-base font-semibold text-slate-950 dark:text-white">10. Disclaimers and liability</h2>
        <p>The service is provided on an available basis. To the extent permitted by applicable law, Forex Weaver makes no promise that the service will be suitable for a particular trading strategy or produce any particular result. Nothing in these terms excludes liability that cannot lawfully be excluded. To the extent permitted by law, the service operator is not responsible for indirect loss, lost profits, market losses, broker actions, connectivity failures or decisions you make using the service.</p>
      </section>
      <section>
        <h2 className="mb-2 text-base font-semibold text-slate-950 dark:text-white">11. Changes to these terms</h2>
        <p>These terms may be updated as the service changes or legal requirements develop. The current version and its effective date will be shown on this page. Where a material change requires renewed consent, you will be asked to accept the updated version before continuing to use the affected feature.</p>
      </section>
      <section>
        <h2 className="mb-2 text-base font-semibold text-slate-950 dark:text-white">12. Contact and questions</h2>
        <p>If you have a question about these terms or an invitation, use the official Forex Weaver support channel made available in the application. Do not send passwords, one-time codes or recovery secrets to support.</p>
      </section>
      <p className="border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-slate-700">These are platform terms and are not a substitute for legal advice. The operator should obtain a local legal review before treating this version as final for public launch.</p>
      <p><Link className="underline" href="/terms">Open the full Terms and Conditions page</Link></p>
    </div>
  );
}
