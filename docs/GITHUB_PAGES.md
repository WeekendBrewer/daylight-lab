# Publish Daylight Lab on GitHub Pages

Prepared December 27, 2026.

This is a static website. Its HTML, styles, scripts and map data are bundled. No build command, package installation, API key or application server is required.

## Upload through GitHub

1. Extract the ZIP on your computer.
2. Create a GitHub repository, for example `daylight-lab`. A public repository is the simplest option for GitHub Free.
3. In the repository, select Add file > Upload files.
4. Upload the extracted application contents, preserving the folders. The entry page, `index.html`, must be at the repository root. Do not upload only the ZIP or put the application inside an extra parent folder.
5. Commit the upload to `main`.
6. Open Settings > Pages.
7. Under Build and deployment, choose Deploy from a branch.
8. Select the `main` branch and the `/(root)` folder, then select Save.
9. Open the website address shown by GitHub Pages after deployment finishes. For a project repository, the address normally follows `https://USERNAME.github.io/daylight-lab/`.

GitHub documents branch publication and its supported source folders in [Configuring a publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). Deployment can take several minutes; GitHub's [Pages quickstart](https://docs.github.com/en/pages/quickstart) notes that changes can take up to ten minutes to appear.

## Files and settings

Keep the application folders beside `index.html`. Paths are relative so that the site works in a project repository, as well as at a domain root. Retain the included `.nojekyll` file if it is visible in your extracted files; it tells GitHub to serve the static files without Jekyll processing. If a file picker hides it, create a new empty file named `.nojekyll` at the repository root.

The `docs` folder contains documentation. Do not select `/docs` as the Pages publishing folder for this package.

GitHub Pages serves a website to its configured audience. The ZIP does not contain credentials or a connection to a GitHub account, and creating the package does not publish it.

## Preview before publishing

Open `index.html` in a current desktop browser after extracting the entire package. The app uses classic scripts and bundled assets, so its core functionality does not require a development server.

For an optional local server, run the following from the extracted application folder, then open `http://localhost:8000`:

```bash
python3 -m http.server 8000
```

## Update the site

Upload changed files to the same locations and commit to `main`. GitHub republishes the selected source when changes are pushed. If an old version remains visible, refresh the browser and check the repository's Actions tab for the Pages deployment result.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| GitHub shows a README instead of the app | Confirm that `index.html` is at the selected publishing root. |
| Page is unstyled or controls do not respond | Confirm that the `assets` and `js` folders were uploaded with their original filenames and directory structure. |
| A 404 page appears | Confirm `main` and `/(root)` in Pages settings, then wait for deployment to finish. |
| Rules differ between computers | Update the browser and operating system. Local time rules depend on the browser's installed time-zone data. |

## Official references

- [GitHub Pages quickstart](https://docs.github.com/en/pages/quickstart)
- [Configuring a publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
- [Creating a GitHub Pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)
