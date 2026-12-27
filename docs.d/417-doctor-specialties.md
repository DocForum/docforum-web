---
file: ARCHITECTURE_ESSENTIALS.md
section: Known assumptions
---
### A doctor's own specialties (issue #417)

Checked against `docforum-core` `5219fc0`. `PUT /doctors/me/specialties` takes
`{ specialtyIds }`, replaces the whole set and returns `{ specialties }`
without any review status. Kept assignments keep their status; new ones start
`pending`.

- **`GET /doctors/me` does not return the assignments.** The web client reads an
  assumed optional field, `specialties: { specialty: { id, name, slug,
  isRetired }, verificationStatus, rejectionReason, reviewDate }[]`, named after
  core's `DoctorSpecialty` columns. Only the mock API sends it today.
- **Without that field** a verified doctor's list comes from the public
  `GET /doctors/:id`, which lists every assignment (pending, rejected and
  retired ones too, so nothing is lost on save) but no review status, so the picker says the status
  is not available. An unverified doctor's list cannot be read at all: the picker
  says so, and asks for confirmation before a save, because that save replaces
  whatever is stored.
- **No resubmit call exists.** A rejected specialty is reviewed again after it
  is withdrawn and claimed once more.
