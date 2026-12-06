# Week plan

A shared plan of what the household eats each day. A week starts on the day the grocery delivery
arrives, so the plan matches one delivery.

The app stores the entries by date, not by week. A week is the seven days from the week start day
onward. If the week start day changes, the existing entries keep their dates and only the grouping
into weeks changes.

## Access

- [x] Only logged-in users can view and edit the week plan.
- [x] All users share one plan.
- [x] The week view is a tab next to the recipe list. The tab is hidden from users who aren't logged
      in.
- [x] The week tab has two views: the week view and the [week stream](#week-stream). A switch at the
      start of the controls row moves between them. The week tab always opens the week view.

## Entries

- [x] A day can have any number of entries, also none.
- [x] Each entry has a text and an optional note.
- [x] An entry can link to a recipe. The text is shown in the plan, not the recipe title.
- [x] If the user deletes a recipe, the entries that link to it keep their text and lose the link.

## Viewing

- [x] The view shows one week at a time, all seven days at once.
- [ ] The week start day is a setting that any logged-in user can change. Saturday is the default.
- [x] The view opens on the current week and highlights today.
- [x] User can move to the previous and next week, and back to the current week. User can browse any
      week in the past or the future. A week with no entries shows as empty.
- [x] Each week has its own URL, so a link or a reload opens the same week.
- [x] An entry that links to a recipe links to the recipe page.
- [x] On every day and in every week, each entry that links to a recipe has a button that opens the
      cooking view.
- [x] If another user changes the week, the view shows the change without a reload.
- [x] The view has no page title. The controls are on one row at the top of the page: first the
      switch between the views, then the week browser, then the button that opens the edit view.

## Editing

- [x] User edits one week at a time in a separate edit view.
- [x] The app saves each change at once.
- [x] User can edit any week, also past weeks.
- [x] User adds an entry by typing into a field for that day. The field suggests matching recipes.
      If the user picks a recipe, the entry links to it and its text starts as the recipe title. The
      user can also add the typed text without a link.
- [x] User can edit the text and the note of an entry, and remove the entry.
- [x] User can add, change and remove the recipe link of an existing entry.
- [x] User can reorder entries within a day and move them to another day of the same week by
      dragging.
- [x] User can move an entry to any date, also in another week, by picking the date from a date
      picker.
- [x] The app records each change with the user who made it and what changed.
- [x] User can view the change history of a week in the edit view. The history is for reading only,
      so the user restores an old entry by hand.

## Week panel

A panel on the right side of the app, where the user plans a week. The panel is part of the app
layout, not of a single page, so the plan stays at hand while the user browses recipes or reads one.
On the [recipe list](recipe-list.md#week-panel), the [week stream](#week-stream), the week view, and
the week edit view, the user can also drag items from the page to the days.

- [x] The panel is available only to logged-in users on desktops and tablets. Phones don't show it.
- [x] The panel shows on the recipe list, the [recipe page](recipe-page.md), the week view, the week
      stream, and the week edit view. It doesn't show on the [cooking view](cooking-view.md), the
      [editor](editor.md), the [profile page](profile.md), the login page, or the
      [shared pages](recipe-page.md#sharing) of a recipe.
- [x] Moving from one page to another doesn't reload the panel or change whether it's open or which
      week it shows.
- [x] A handle on the right edge of the page opens the panel. Clicking or dragging the handle opens
      and closes the panel.
- [x] The panel shows one week of the plan, with all seven days. It opens on next week. Arrows move
      to the previous and the next week.
- [x] The panel shows all entries of each day. An entry that links to a recipe shows its photo. The
      panel doesn't show the notes.
- [x] User can drag an entry from one day to another day of the week in the panel.
- [x] User can remove an entry from its day with the × button on the entry. There is no undo, but
      the [change history](#editing) records the removal.
- [x] User can add an entry to a day with no entries by clicking the day's placeholder. A field for
      adding an entry takes the place of the placeholder and works as in the [edit view](#editing).
      After the user adds an entry, the field closes. The user adds more entries to a day by
      dragging them from other days.
- [x] Only one day has the field open at a time. If the user drags an item over that day, the field
      closes.
- [x] The app saves each change at once, as the week edit view does.
- [x] If another user changes the week, the panel shows the change without a reload.
- [x] A link in the panel opens the edit view of the week.
- [x] The browser remembers whether the panel is open and which week it shows. After a day without
      use, the panel starts closed and on next week again.
- [x] All pages that show the panel share the remembered panel state.

### Dragging between the panel and the week pages

When the user drags an entry between the panel and a week page, the new entry has the same text and
recipe link, without the note, as when dragging from the [week stream](#planning). The original
entry stays where it is. A drag always copies, also when the panel and the edit view show the same
week.

- [x] User can drag an entry from the week view to a day in the panel.
- [x] In the week edit view, the user can drag an entry from the edited week to a day in the panel,
      and from the panel to a day of the edited week. This way the user can browse earlier weeks in
      the panel and copy meals from them.

## Week stream

A view of the past weeks side by side, to find ideas for the next week's plan from what the
household has eaten before. The user scrolls the weeks sideways and drags meals to the
[week panel](#week-panel).

### Layout

- [x] The week stream has its own URL.
- [x] Phones don't show the week stream or the switch to it.
- [x] Each week is a column with the dates of the week and a label that tells how far the week is
      from now, such as two weeks ago, this week, or next week.
- [x] The weeks are in date order, with the oldest on the left. The user scrolls them sideways.
- [x] The view opens with the current week at the right edge of the page. If all the weeks fit on
      the page, they all show.
- [x] The controls are on one row at the top of the page: first the switch between the views, then
      the other controls aligned to the right. The view has no page title and no arrow buttons.
- [x] The page scrolls down as far as the tallest week needs. The sideways scroll bar is at the
      bottom of the weeks.
- [x] A switch shows the entries grouped by day. Each group shows its day and date. When the switch
      is off, each week shows its entries as one list. The switch is on when the page opens, and the
      browser doesn't remember it.

### Weeks

- [x] A past week hides its days with no entries. A week with no entries shows that it is empty.
- [x] The current week and the future weeks show all seven days. A day with no entries shows that it
      isn't planned yet.
- [x] The stream shows the current week and next week, also when they're empty. After next week, it
      shows the weeks up to the last week that has entries, with any empty weeks in between. A card
      after the last week says that there are no plans further ahead.
- [x] The stream starts from the oldest week that has entries. A card before it says that there are
      no earlier plans.
- [x] An entry that links to a recipe shows its photo and links to the recipe page. The week stream
      has no button for the cooking view, and it doesn't show the notes.
- [x] The dates of a week link to the week view of that week.
- [x] If another user changes the current week or a future week, the stream shows the change without
      a reload.

### Loading

- [x] The stream loads the weeks 10 at a time.
- [x] Older weeks load on their own as the user scrolls left, with no button to click. The stream
      loads the next batch when the user has scrolled past the middle of the loaded weeks, so that
      the weeks are ready before the user reaches them.
- [x] When older weeks appear on the left, the weeks on the page stay where they are.

### Planning

- [x] User can drag any entry from the stream to a day in the week panel. The panel gets a new entry
      with the same text and recipe link, without the note. The entry in the stream stays where it
      is.
- [x] User can drag entries without a recipe link too.
- [x] Changes made in the week panel show in the stream at once.

## Not required

These follow the [simplicity rule](general.md#simplicity).

- The panel has no button for adding an entry to a day that has entries. The panel stays clean and
  compact. To add one, the user adds it to an empty day and drags it to the right day.
- The user can't drag entries from the panel to the week view, because the week view is for reading
  only.
- A drag between the panel and the week edit view doesn't move an entry, even within one week. It
  copies, like the other drags between a page and the panel.
