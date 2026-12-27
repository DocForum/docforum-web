Phase W7: Replace hand-written route strings in patient, public and feature components with paths builders ([issue #466](https://github.com/DocForum/docforum-web/issues/466)).

Patient and public pages (PatientDashboardPage, LabResultDetailPage, FaqPage,
HowItWorksPage, ForFacilitiesPage, PublicPrivacyPage, WaitlistPage, PaymentDetailPage,
OrderDetailPage, AppointmentDetailPage) plus feature components (InviteLanding,
DisputeDetail, VerificationDetail, BookingFlow, DoctorProfileView, Layout) and
RoleGate now build every link through `paths.*` or `patientSections`. Added missing
builders: `patientSections.appointments`, `patientSections.doctors`, `paths.patient.book`,
`paths.doctor.profile`, `paths.doctor.verification`, `paths.doctor.referrals`,
`paths.doctor.appointments`. `local/no-route-literals` is an error for
`src/features/**` and `src/components/**`. No link text or target changed.
