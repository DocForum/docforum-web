The facility map now projects facilities with Web Mercator maths matching the
OpenStreetMap tiles, so markers land on their real coordinates instead of
being scaled from raw latitude and longitude. Facilities outside the rendered
tile grid are counted under the map, facilities without a location are listed
separately instead of being plotted at an invented point, and the marker,
attribution and location copy is translated.

Closes [#450](https://github.com/DocForum/docforum-web/issues/450).
