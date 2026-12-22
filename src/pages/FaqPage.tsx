import { Link } from 'react-router-dom';
import { PublicCallout, PublicPage } from '../components/PublicPage';
import { useRichT, useT, type RichTextTag } from '../i18n/useT';

const ROADMAP_URL = 'https://github.com/DocForum/docforum-web/blob/main/ROADMAP.md';

const strong: RichTextTag = (chunks) => <strong>{chunks}</strong>;
const linkTo = (to: string): RichTextTag => (chunks) => <Link to={to}>{chunks}</Link>;
const externalLink = (href: string): RichTextTag => (chunks) => <a href={href}>{chunks}</a>;
import { paths } from '../routes/paths';


export function FaqPage() {
  const t = useT();
  const richT = useRichT();

  return (
    <PublicPage
      path="/faq"
      heading={t('faq.heading', 'Frequently asked questions')}
      title={t('faq.metaTitle', 'FAQ — DocForum')}
      description={t(
        'faq.metaDescription',
        'Who can sign up, what the public preview includes, how facility accounts work, and how DocForum handles your data.',
      )}
    >
      <PublicCallout title={t('faq.preview.title', 'Public preview')}>
        <p>
          {t(
            'faq.preview.body',
            'This deployment is a preview of DocForum, not a production health service. Data in it can be reset. See “Is this production?” below.',
          )}
        </p>
      </PublicCallout>

      <h2>{t('faq.what.title', 'What is DocForum?')}</h2>
      <p>
        {richT(
          'faq.what.body',
          'A web platform that keeps a hospital journey in one thread: find a doctor by real availability, book with a structured intake, get referred with the context already attached, receive structured prescriptions and lab orders, and fulfil them at a chosen lab or pharmacy whose payment releases only on confirmed fulfillment. <flow>The full flow is described step by step here</flow>.',
          { flow: linkTo('/how-it-works') },
        )}
        A web platform that keeps a hospital journey in one thread: find a doctor by real
        availability, book with a structured intake, get referred with the context already
        attached, receive structured prescriptions and lab orders, and fulfil them at a chosen lab
        or pharmacy whose payment releases only on confirmed fulfillment.{' '}
        <Link to={paths.howItWorks}>The full flow is described step by step here</Link>.
      </p>

      <h2>{t('faq.production.title', 'Is this production?')}</h2>
      <p>
        {t(
          'faq.production.body',
          'No. This is a public front-end preview connected to a preview backend: accounts, data, and the database behind them are disposable and may be reset. Do not rely on it for real medical records or anything you cannot afford to lose, and do not treat anything on this site as a certification, compliance claim, uptime promise, or pricing offer.',
        )}
      </p>

      <h2>{t('faq.accounts.title', 'Who can create an account?')}</h2>
      <p>
        {richT(
          'faq.accounts.body',
          'Patients and doctors self-register — those are the two self-serve roles. Lab, pharmacy and clinic <strong>facility accounts are invited by an administrator</strong>, and administrator accounts are seeded/invited too. Login works for every role; sign-up does not offer facility registration by design.',
          { strong },
        )}
      </p>

      <h2>{t('faq.verified.title', 'Do doctors have to be verified?')}</h2>
      <p>
        {t(
          'faq.verified.body',
          'Yes. Only verified doctors can appear in patient search, verification is manual and administrator-gated for version one, and specialties come from a controlled vocabulary rather than free text. Signing up does not by itself list a doctor.',
        )}
      </p>

      <h2>{t('faq.emergency.title', 'Does DocForum replace emergency care?')}</h2>
      <p>
        {t(
          'faq.emergency.body',
          'No — and it is an explicit non-goal. DocForum is not an emergency or ambulance-dispatch service and not a substitute for in-person medical judgement. For emergencies, contact your local emergency number.',
        )}
      </p>

      <h2>{t('faq.mobile.title', 'Is there a mobile app?')}</h2>
      <p>
        {t(
          'faq.mobile.body',
          'Version one is a responsive web app that works in a mobile browser; a native app wrapper is a later phase, not something available today.',
        )}
      </p>

      <h2>{t('faq.cost.title', 'How much does it cost?')}</h2>
      <p>
        {richT(
          'faq.cost.body',
          'No pricing is published for this preview, and consultation pricing is explicitly out of scope for version one in the product requirements. Payments that do exist in the product concern facility fulfillment, held in escrow until the work is confirmed — on Stellar <strong>testnet</strong> in this preview.',
          { strong },
        )}
      </p>

      <h2>{t('faq.dependents.title', 'Can I book for my child or someone I care for?')}</h2>
      <p>
        {t(
          'faq.dependents.body',
          'Yes, if you are their guardian: add them as a dependent, book and view records on their behalf with the acting-for switcher, and hand the account over when they come of age. The dependents and health-profile screens are live in this preview.',
        )}
      </p>

      <h2>{t('faq.data.title', 'How is my health data handled?')}</h2>
      <p>
        {richT(
          'faq.data.body',
          'Intake and consultation notes are visible to you, the treating doctors in that care thread, and the fulfilling facility for that specific order — not the whole platform. Sessions stay in memory, location never leaves the browser, and there are no advertising or analytics scripts. The details, including the draft status of this notice, are on the <privacy>privacy page</privacy>.',
          { privacy: linkTo('/privacy') },
        )}
        Intake and consultation notes are visible to you, the treating doctors in that care thread,
        and the fulfilling facility for that specific order — not the whole platform. Sessions stay
        in memory, location never leaves the browser, and there are no advertising or analytics
        scripts. The details, including the draft status of this notice, are on the{' '}
        <Link to={paths.privacy}>privacy page</Link>.
      </p>

      <h2>{t('faq.export.title', 'Can I get my data out or delete my account?')}</h2>
      <p>
        {t(
          'faq.export.body',
          'Both, from account settings: a password-confirmed machine-readable export (available for {hours, plural, one {# hour} other {# hours}} once ready), and account deletion with a typed confirmation — identity details are scrubbed, while clinical and payment records are retained de-identified to meet statutory retention. Deletion waits if you still have active orders or unreleased funded escrow.',
          { hours: 24 },
        )}
      </p>

      <h2>{t('faq.now.title', 'What actually works right now?')}</h2>
      <p>
        {richT(
          'faq.now.body',
          'Accounts, the patient health profile and dependents, the care thread timeline, the facility finder, the doctor queue and consultation notes, the messages inbox, practice insights, and the facility workspace (verify, queue, team, payouts). Still building: patient doctor search and booking screens, the appointment list, and the referral accept screen — all on the <roadmap>public roadmap</roadmap>.',
          { roadmap: externalLink(ROADMAP_URL) },
        )}
      </p>

      <h2>{t('faq.code.title', 'Who can see the code?')}</h2>
      <p>
        {t(
          'faq.code.body',
          'It is an open-source project under the Apache 2.0 license — you can read this frontend and its backend, file issues, and check any claim on this site against the code.',
        )}
      </p>
      <p>
        {richT(
          'faq.footer.links',
          '<doctors>For doctors</doctors> · <facilities>For facilities</facilities> · <accessibility>Accessibility statement</accessibility> · <signup>Sign up</signup>',
          {
            doctors: linkTo('/for-doctors'),
            facilities: linkTo('/for-facilities'),
            accessibility: linkTo('/accessibility'),
            signup: linkTo('/signup'),
          },
        )}
        <Link to={paths.forDoctors}>For doctors</Link> · <Link to={paths.forFacilities}>For facilities</Link>{' '}
        · <Link to={paths.accessibility}>Accessibility statement</Link> ·{' '}
        <Link to={paths.signup}>Sign up</Link>
      </p>
    </PublicPage>
  );
}
