# Note Media Navigator

**A list of figures and tables for the note you are working on.**

Long notes collect figures, tables, PDFs and recordings, and finding one again means scrolling. Note Media Navigator lists everything the current note embeds in a sidebar, in the order it appears, each with a preview. Click a card to jump to that place in the note.

![The Note media pane beside a long note: clicking cards jumps to a chart, a PDF and a video in the note; the chips hide and show each kind; the thumbnail size and a wider sidebar change the number of columns](assets/note-media-navigator-demo.webp)

## What it lists

- **Images and SVG** embedded with `![[figure.png]]`, `![caption](figure.png)` or an HTML `<img>` tag, from the vault or the web.
- **PDFs, video and audio** embedded the same ways. A PDF card shows the page the link opens at (the first, or the one in `#page=3`) in its own proportions, a video card the first frame, and audio a tile.
- **Tables:** Markdown pipe tables and HTML `<table>`s, previewed with their first six rows and five columns.

Code blocks, inline code, `%%` comments and the note's properties are skipped. A file embedded twice is listed twice.

## Usage

| Do this                              | How                                                                                       |
| ------------------------------------ | ----------------------------------------------------------------------------------------- |
| Open the pane                        | Ribbon icon **Open note media**, or the command **Note Media Navigator: Open note media** |
| Go to an item in the note            | Click its card                                                                            |
| Embed it in a note                   | Drag the card into a note, the same one or one in another tab or split                   |
| Copy it to paste into another app    | Right-click → **Copy image**, **Copy page as image** or **Copy table**, or Cmd-C (macOS) or Ctrl-C on a selected card |
| Copy its embed                       | Right-click → **Copy embed**, for `![[figure.png]]` or `![](https://…)`                  |
| Open the file in a new tab           | Cmd-click (macOS), Ctrl-click or middle-click; a web address opens in the browser        |
| Open the file in a split             | Cmd-Option-click (macOS) or Ctrl-Alt-click                                                |
| Show the file in Finder or Explorer  | Option-click (macOS) or Alt-click                                                         |
| More actions                         | Right-click a card (press and hold on a phone)                                            |
| Show or hide one kind                | Click its chip: Images, SVG, PDF, Video, Audio or Tables                                  |
| Make the cards larger or smaller     | Move the **Thumbnail size** slider: 50% gives two columns, 25% four, 100% one             |

Cards of different heights stack into columns without gaps. Each card goes into the column that is shortest so far, so a card further down the pane always comes later in the note.

A dragged card drops an embed such as `![[figure.png]]` where you let go: a link to the file where it already is, so nothing is copied in the vault. The link follows your **Files and links** settings (wikilink or Markdown, shortest or relative path) for the note it lands in, and keeps a PDF page such as `#page=2`. Tables cannot be dragged.

### Copying into other apps

**Copy** puts a card on the clipboard in the forms that chat apps, PowerPoint, Word, Keynote and mail apps paste:

| Card                         | What goes on the clipboard                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------ |
| PNG, JPEG, WebP, GIF, AVIF   | The image as a PNG, at its own size. A GIF keeps its first frame                          |
| SVG                          | The SVG itself, plus a PNG of it at least 2000 px wide. Apps that read SVG keep the vector, the rest paste the PNG |
| PDF in the vault             | The page the link opens at, as a PNG at 220 dpi                                            |
| Table                        | The table as HTML, which Office and mail apps paste as a real table with borders, plus the note's Markdown as plain text, which chat apps and plain-text fields paste |
| Video, audio, web PDF        | The embed, since there is nothing to paste as content                                      |

Links to other notes inside a table become their text, since their addresses mean nothing outside the vault. When an image cannot be read or drawn (a HEIC or TIFF photo, for example), its embed is copied instead and a notice says so.

The pane follows the note you last worked in and updates as you type. The pane opens when you turn the plugin on; afterwards Obsidian keeps it where you put it, and once closed it stays closed until you open it again. The chips and the thumbnail size are remembered.

## Compatibility

- Live Preview, Source mode and Reading view. In Reading view a click scrolls the note to the item.
- Desktop and mobile. Showing a file in Finder or Explorer and dragging cards into notes are desktop only. Copying has been checked on macOS only.
- Embedded notes, Canvas files, drawings from other plugins and content other plugins generate while a note renders are not listed.
- Not detected: HTML media tags whose `src` spans several lines, and Markdown embeds whose address has an unescaped `)`.

## Privacy

The plugin sends nothing anywhere. Images and videos the note embeds from the web load in their cards, as they do in the note. Copying a web image downloads it once, through Obsidian's own request function. PDFs from the web are not loaded; their card shows an icon.

## Installation

To install it by hand, download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/adalach/obsidian-note-media-navigator/releases/latest) into `<vault>/.obsidian/plugins/note-media-navigator/` and turn it on under **Settings → Community plugins**. [BRAT](https://github.com/TfTHacker/obsidian42-brat) can install pre-releases from `adalach/obsidian-note-media-navigator`.

## Development

Building from source, the tests and the code layout are described in [DEVELOPMENT.md](DEVELOPMENT.md).

## License

[MIT](LICENSE) © Agata Dalach
