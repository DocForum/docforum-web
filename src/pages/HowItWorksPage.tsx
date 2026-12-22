import { Link } from 'react-router-dom';
import { PublicCallout, PublicPage } from '../components/PublicPage';
import { useRichT, useT, type RichTextTag } from '../i18n/useT';

const ROADMAP_URL = 'https://github.com/DocForum/docforum-web/blob/main/ROADMAP.md';

const strong: RichTextTag = (chunks) => <strong>{chunks}</strong>;
const em: RichTextTag = (chunks) => <em>{chunks}</em>;
const linkTo = (to: string): RichTextTag => (chunks) => <Link to={to}>{chunks}</Link>;
const externalLink = (href: string): RichTextTag => (chunks) => <a href={href}>{chunks}</a>;
import { paths } from '../routes/paths';
export function HowItWorksPage() {
  const t = useT();
  const richT = useRichT();

  return (
    <PublicPage
      path="/how-it-works"
      heading={t('howItWorks.heading', 'How DocForum works')}
      title={t('howItWorks.metaTitle', 'How it works — DocForum')}
      description={t(
        'howItWorks.metaDescription',
        'Book a verified doctor’s real availability, consult, get referred with context, receive structured orders, and fulfil them at a chosen facility.',
      )}
    >
      <p>
        {t(
          'howItWorks.intro',
          'DocForum collapses a multi-visit hospital journey into one continuous thread. A symptom becomes a booking, a referral, a structured prescription or lab order, and a settled fulfillment — without the patient re-explaining themselves at every desk.',
        )}
      </p>

      <PublicCallout title={t('howItWorks.preview.title', 'This site is a public preview')}>
        <p>
          {richT(
            'howItWorks.preview.body',
            'The flow below is how the product is designed to work end to end. Not every screen in it ships yet — see <strong>“What works in the preview today”</strong> below for what you can use right now, and the <roadmap>project roadmap</roadmap> for the rest. Nothing here is a certification, a regulatory claim, or a service-level guarantee.',
            { strong, roadmap: externalLink(ROADMAP_URL) },
          )}
        </p>
      </PublicCallout>

      <h2>{t('howItWorks.flow.title', 'The flow')}</h2>
      <ol className="steps">
        <li>
          <h3>{t('howItWorks.flow.account.title', 'Create an account')}</h3>
          <p>
            {richT(
              'howItWorks.flow.account.body',
              'Patients and doctors sign up themselves and get separate roles with separate capabilities. Lab, pharmacy and clinic accounts are <strong>invited by an administrator</strong> rather than self-registered, which keeps fulfillment tied to a curated partner list.',
              { strong },
            )}
          </p>
        </li>
        <li>
          <h3>
            {t('howItWorks.flow.find.title', 'Find a doctor by specialty and real availability')}
          </h3>
          <p>
            {richT(
              'howItWorks.flow.find.body',
              'Patients search by specialty and open time slots. Only <strong>verified doctors</strong> appear in search results, and verification is manual and administrator-gated for version one — specialty is a controlled vocabulary, not free text.',
              { strong },
            )}
          </p>
        </li>
        <li>
          <h3>{t('howItWorks.flow.book.title', 'Book with a structured intake')}</h3>
          <p>
            {t(
              'howItWorks.flow.book.body',
              'A booking requires a structured description of the issue — symptoms, duration, severity — before it is confirmed, not a blank free-text box. Slots are claimed with a conditional database update, so {patients, plural, one {# patient racing for the same slot can never win} other {# patients racing for the same slot can never both win}}: double-booking is treated as a defect class, not a retry.',
              { patients: 2 },
            )}
          </p>
        </li>
        <li>
          <h3>{t('howItWorks.flow.consult.title', 'Consult with the context already there')}</h3>
          <p>
            {richT(
              'howItWorks.flow.consult.body',
              'The doctor sees the intake and the care history before the visit, writes consultation notes, and closes the consultation as <em>resolved</em>, <em>referred</em>, or <em>needs follow-up</em>.',
              { em },
            )}
          </p>
        </li>
        <li>
          <h3>{t('howItWorks.flow.refer.title', 'Refer without starting over')}</h3>
          <p>
            {t(
              'howItWorks.flow.refer.body',
              "A referral carries the original intake, the consultation notes, the referring doctor's identity, and the target specialty. The patient confirms the referral, and the new booking is pre-populated — nobody re-types the same history at the next desk.",
            )}
          </p>
        </li>
        <li>
          <h3>{t('howItWorks.flow.orders.title', 'Issue structured orders')}</h3>
          <p>
            {t(
              'howItWorks.flow.orders.body',
              'Prescriptions are structured (drug, dosage, frequency, duration) and lab orders specify test type and urgency, so a pharmacy or lab can act on them unambiguously. Each order belongs to exactly one prescribing doctor and one patient, and is immutable once issued — corrections create a new version rather than editing history.',
            )}
          </p>
        </li>
        <li>
          <h3>{t('howItWorks.flow.settle.title', 'Fulfill, confirm, settle')}</h3>
          <p>
            {t(
              'howItWorks.flow.settle.body',
              "The patient picks a qualified lab or pharmacy for that specific order. The facility fulfills it (labs can attach results), the fulfillment is confirmed, and the facility's payment — held in escrow until then — is released. Results become visible to the patient and the ordering doctor.",
            )}
          </p>
        </li>
      </ol>

      <h2>{t('howItWorks.previewToday.title', 'What works in the preview today')}</h2>
      <p>
        {t(
          'howItWorks.previewToday.intro',
          'This deployment is a front-end preview connected to a preview backend. Currently usable:',
        )}
      </p>
      <ul>
        <li>
          {richT(
            'howItWorks.previewToday.accounts',
            '<strong>Accounts and sessions</strong> — patient and doctor self-serve sign-up, login for every role, logout, account settings.',
            { strong },
          )}
        </li>
        <li>
          {richT(
            'howItWorks.previewToday.patientTools',
            '<strong>Patient tools</strong> — health profile (allergies, conditions, medications), dependents with guardian handover, booking and viewing on behalf of a dependent, the care thread timeline, the facility finder with distance sorting, data export and account deletion.',
            { strong },
          )}
        </li>
        <li>
          {richT(
            'howItWorks.previewToday.doctorTools',
            "<strong>Doctor tools</strong> — today's appointments and live queue with start/complete and a running-delay override, consultation notes with sign-off and addenda, a messages inbox across patient threads, and private practice insights.",
            { strong },
          )}
        </li>
        <li>
          {richT(
            'howItWorks.previewToday.facilityTools',
            '<strong>Facility tools</strong> — staff invitations, scan-to-verify at the counter, a fulfillment queue that attributes every action, and a payout ledger with plain-language escrow terms (Stellar <strong>testnet</strong>).',
            { strong },
          )}
        </li>
        <li>
          {richT(
            'howItWorks.previewToday.payments',
            "<strong>Payments</strong> — wallet linking and escrow status, always read from DocForum's own API.",
            { strong },
          )}
        </li>
      </ul>
      <p>
        {t(
          'howItWorks.previewToday.notYet',
          'Not yet: the patient-facing doctor search and booking screens, the appointment list, the referral accept screen, and the patient orders list — all open on the roadmap.',
        )}
      </p>

      <h2>{t('howItWorks.why.title', 'Why it is built this way')}</h2>
      <ul className="plain">
        <li>
          {richT(
            'howItWorks.why.privacy',
            '<strong>Privacy by scope.</strong> Intake and consultation notes are visible to the patient, the treating doctors in that care thread, and the fulfilling facility for that specific order — not to the whole platform.',
            { strong },
          )}
        </li>
        <li>
          {richT(
            'howItWorks.why.audit',
            '<strong>Auditability.</strong> Every state change on a referral, prescription, or lab order records who changed it and when, because this is health data.',
            { strong },
          )}
        </li>
        <li>
          {richT(
            'howItWorks.why.integrity',
            '<strong>Data integrity over convenience.</strong> Orders are append-only and versioned; availability claims are enforced in the database, not in UI code.',
            { strong },
          )}
        </li>
      </ul>

      <h2>{t('howItWorks.next.title', 'Next steps')}</h2>
      <p>
        {richT(
          'howItWorks.next.body',
          'New here? Read the <faq>FAQ</faq>, or see <doctors>DocForum for doctors</doctors> and <facilities>DocForum for facilities</facilities>. Ready to try it? <signup>Create an account</signup> or <login>log in</login>.',
          {
            faq: linkTo('/faq'),
            doctors: linkTo('/for-doctors'),
            facilities: linkTo('/for-facilities'),
            signup: linkTo('/signup'),
            login: linkTo('/login'),
          },
        )}
        New here? Read the <Link to={paths.faq}>FAQ</Link>, or see <Link to={paths.forDoctors}>DocForum for
        doctors</Link> and <Link to={paths.forFacilities}>DocForum for facilities</Link>. Ready to try
        it? <Link to={paths.signup}>Create an account</Link> or <Link to={paths.login}>log in</Link>.
      </p>
    </PublicPage>
  );
}
