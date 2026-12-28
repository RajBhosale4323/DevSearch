# Starter guides

The 164 starter topics are selected examples, not full language specifications. Some examples are fragments for an existing project or a command-line session. The topic note and the text next to each example describe the context. CLI reference cards do not run commands, install tools, or access cloud accounts.

## What counts as popular?

`selection.json` maps each named row at **5.0% or above** in the **All Respondents** tables for languages, web technologies, databases, cloud development and code testing in the [2026 Stack Overflow Developer Survey](https://survey.stackoverflow.co/2026/technology/data) to a topic ID. Use each table's own percentage, not a percentage of the whole survey. Exclude “Other”. HTML/CSS maps to both topics, PostgreSQL maps to the existing PostgreSQL SQL guide, and Supabase is shared. A combined label does not mean support for every variant: for example the shell guide covers Bash. Additional developer tools, JS libraries, data science packages and languages are editorial choices, not survey rankings.

## Edit and verify

1. Edit the appropriate group JSON here. Each topic has a display name, aliases, an HTTPS manual, an introduction and at least three original examples. A group supplies its folder and default sections; override `sections` for a cross-category topic. Use stable topic IDs and per-topic card IDs so saved cards survive renames. Supply at least four distinct task queries per example, including common beginner wording. The combined manifest exports public recipe titles and queries for the Topics page; `referenceSearchIntents.js` supplies additional title-specific shortcuts. Add a `source` to override the topic manual, or `difficulty` for a non-beginner example.
2. Optionally provide a local SVG in `client/src/icons/starters/` named after the topic. The original starter icons use Devicon 2.18.0 under the [existing MIT license](../../client/src/icons/LICENSE.txt); missing icons use a local monogram. No remote icon requests.
3. From the repository root run `python data/build_catalogue.py`. This rebuilds starter payloads and the combined index offline. Do not edit the generated JSON under `client/public/data/` or `client/dist` by hand.
4. Run `python -m unittest data.test_starters data.test_catalogue` and `npm test`. Tests check the selection, schema, source/data agreement, aliases, folder coverage and first result for every new title and task query. They do not execute every language, check every external URL, or certify full coverage. Run `python data/build_catalogue.py --release-check` separately. Starter guides still require independent review and a pinned source before release.

## Documentation links

`directories.py` records the source URLs. `directory_index.json` holds names, destinations and input digests, not copied manual text. Only for an intentional refresh, obtain and review the upstream index files and save them locally under their topic IDs with no extension. With Beautiful Soup available, run `python data/starters/directories.py /absolute/path/to/indexes`, inspect the changes, then rebuild and test as above. A guide with the same title takes precedence over a directory entry. Some upstream links track rolling releases; a digest records the input, not a guarantee that the linked page will stay unchanged.
