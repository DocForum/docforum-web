Phase W7: tests for the doctor profile's week-view maths across time zones and
DST changes ([issue #429](https://github.com/DocForum/docforum-web/issues/429)), plus a `makeAvailabilitySlot`
test factory. Fixes a bug they found: `nextAvailableAfterWeek` could return a
slot from before the visible week.
