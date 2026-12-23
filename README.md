# T3Code Themes

An unofficial catalog of open-source themes for [T3 Code](https://github.com/pingdotgg/t3code).
The site puts each theme on, so you see it at full size before you copy it.

![Trying on a theme by dragging along the colour strip](docs/try-on.png)

Not affiliated with, endorsed by, or maintained by T3 Tools, Inc.

## Add your theme

1. Put the theme's JSON file in a public GitHub repository.
2. Add an open licence, such as MIT, so the site may host a copy.
3. Mention T3 Code and "theme" in the repository's name or description, and add the topic
   `t3code-theme`.

The catalog looks for new themes every day. Without an open licence, a theme is listed as a link to
its source.

To have a theme removed, open an issue, or add it to `data/exclude.json` in a pull request.

## Run it

You need Node 22.18 or newer. Screenshots also need Google Chrome.

```sh
npm install
npm run dev        # http://localhost:5173
npm test
npm run build      # writes dist/
npm run preview
```

Refresh the data:

```sh
npm run collect    # finds themes on GitHub; uses GITHUB_TOKEN or the gh login
npm run shots      # photographs new and changed themes
```

## Publish it

In the repository's settings, open Pages and set the source to GitHub Actions. The workflow in
`.github/workflows/site.yml` publishes every push to `main` and updates the catalog once a day.

The address of the source repository is `REPO_URL` in `src/lib/config.ts`.

## How it works

| Part | Where |
| --- | --- |
| Finding, checking and storing themes | `scripts/collect.ts` |
| Theme rules, ported from T3 Code | `src/engine` |
| Copy of the T3 Code window | `src/preview` |
| Site | `src/components`, `src/lib`, `src/styles.css` |

Theme CSS runs only inside a sandboxed frame without scripts or network access.

## Licence

The site's code is MIT. Themes keep their own licences, see [THIRD_PARTY.md](THIRD_PARTY.md).
