# Docs 
- https://developers.google.com/tag-platform/tag-manager/templates/gallery

# Piwik PRO
Piwik PRO has no template gallery, so clients on Piwik PRO run Roadtrip Explorer as custom code tags. `piwik.js` is the shared part of those tags: a port of `template.tpl` to plain browser JavaScript. Each tag is its own `CONFIG` block followed by this file.

- When `template.tpl` changes what it sends, make the same change in `piwik.js` and raise `PORT_VERSION` to the new `TEMPLATE_VERSION`.
- "Update Piwik template" in Explorer reads `piwik.js` from `main` and replaces everything from `RX-PORT-BODY` onwards in each tag, so merging to `main` releases it.
- One intended difference from `template.tpl`: when a tag has no `rxMatch`, Apply Start and Apply Complete send the session id and job id joined by a dash, so a site needs no extra setup in its tags.
- Piwik PRO reads the code with simple patterns before it runs: no quote characters inside comments, no double curly braces, and no closing script tag except on the last line.
