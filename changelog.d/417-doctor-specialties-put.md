Phase W3: doctors' specialty claims use core's real
`PUT /doctors/me/specialties` instead of the assumed create, delete and
resubmit calls. Every save sends the full set, the picker locks while one is
in flight, withdrawing a verified specialty asks for confirmation, and a
retired specialty stays visible if assigned but is never offered
([issue #417](https://github.com/DocForum/docforum-web/issues/417)).
