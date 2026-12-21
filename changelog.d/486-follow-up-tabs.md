Follow-up requests now have accessible Open, Booked and Expired tabs, each
loading its own status from `GET /follow-ups/mine?status=`
([issue #486](https://github.com/DocForum/docforum-web/issues/486)).
Open is selected by default, the tab lives in the URL, booked rows link to
the appointment, expired rows explain that the window passed and suggest
booking normally, and booking refreshes both the Open and Booked queries.
