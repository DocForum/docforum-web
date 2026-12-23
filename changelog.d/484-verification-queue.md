The doctor verification and specialty claims consoles now read
docforum-core's real `GET /admin/doctors/verification-queue` with
`kind=profile` and `kind=specialty`
([issue #484](https://github.com/DocForum/docforum-web/issues/484)).
The queues show queue age from `queueAgeSeconds`, mark deactivated doctors and
disable approving them, pass the specialty filter through, and send specialty
decisions through the real
`PATCH /doctors/:doctorProfileId/specialties/:specialtyId/verification` with a
required rejection reason of up to 200 characters. Credential download stays
on its assumed route.
