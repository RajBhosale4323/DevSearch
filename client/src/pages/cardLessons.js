// These supplements are independent of the versioned API inventory. They never
// execute user code. Only the hand-authored button demo has a live preview.
const remote = 'https://git-scm.com/docs/git-remote';
const github = 'https://docs.github.com/en/get-started/git-basics/managing-remote-repositories';
const repo = 'https://github.com/RajBhosale4323/DevSearch';
const links = [ ['Git remote manual', remote], ['Manage remotes on GitHub', github], ['DevSearch repository', repo] ];
const remoteTips = {
    summary: 'Give a local project a short name for its GitHub address. Nothing is uploaded.',
    use: 'You started a project locally and want to connect it to an existing GitHub repository.',
    parts: [
        ['git remote', 'Manage the addresses this local repository remembers.'],
        ['add', 'Record a new name and URL. Run this once, not before every push.'],
        ['origin', 'A conventional nickname for the remote. It is not a branch name.'],
        ['https://…', 'The actual repository address. Use your own URL when working on a different project.'],
    ],
    setup: 'In a practice repository, check git remote -v first. If origin already exists, inspect it rather than adding it again.',
    check: 'git remote get-url origin',
    expected: repo,
    advanced: 'If the URL is correct, stop here. If it is wrong, confirm the intended destination before using git remote set-url origin. If you need both repositories, choose a different remote name instead.',
    pitfall: 'A project copied with git clone normally already has origin. Adding it again produces “remote origin already exists”.',
    related: ['git remote -v', 'git remote get-url origin', 'git remote set-url origin'], resources: links,
};
const git = {
    'remote-add': remoteTips,
    'remote-list': {
        use: 'Before sharing work, confirm which repositories Git can fetch from and push to.',
        advanced: 'A remote may have different push and fetch addresses. Inspect the push URL separately if the two lines differ.',
        check: 'git remote get-url --push origin',
        pitfall: 'Do not post terminal output that contains access tokens or private URLs.',
        related: ['git remote add origin', 'git remote get-url origin'], resources: links,
    },
    'remote-get': {
        use: 'Read the current destination without changing it.',
        advanced: 'The default shows the first fetch URL. Add --all to inspect all fetch URLs for the same remote.',
        check: 'git remote get-url --all origin',
        pitfall: 'A URL alone does not prove you have permission to push.',
        related: ['git remote -v', 'git remote add origin'], resources: links,
    },
    'remote-change': {
        use: 'Correct a saved URL after a repository move. Inspect the old value before making a change.',
        setup: 'Check git remote get-url origin and keep the old URL. Do not change a working destination just to clear an error.',
        check: 'git remote get-url origin', expected: repo,
        advanced: 'set-url changes the existing remote in this local repository. It does not rename the repository on GitHub. Restore the previous URL with set-url if you made a mistake.',
        pitfall: 'If origin is absent, choose add instead of set-url.', related: ['git remote get-url origin', 'git remote add origin'], resources: links,
    },
    'init-main': {
        use: 'Start tracking a project that does not already have Git history.',
        check: 'git branch --show-current', expected: 'main',
        advanced: 'The initial branch has a name but no commits yet. Its first commit will start the recorded history.',
        pitfall: 'If you already have a remote project with history, clone it rather than creating an unrelated repository.',
        related: ['git remote add origin', 'git clone into a new folder'],
    },
    'add-readme': {
        use: 'Stage only the README while leaving edits to other files out of the next snapshot.',
        setup: 'Use a practice folder with a new or edited README.md. Preview the selection with git add --dry-run -- README.md.',
        check: 'git diff --staged -- README.md',
        advanced: 'The double dash separates options from file names. Git keeps a staged snapshot, so later edits will not go into the same commit unless staged again.',
        pitfall: 'Staging is local. Your changes are not on GitHub.', related: ['git commit --dry-run', 'git init -b main'],
    },
    'commit-preview': {
        use: 'Check your next commit without creating it.', check: 'git diff --staged',
        advanced: 'Short status uses two columns. The first compares the index with HEAD; the second compares the working files with the index.',
        pitfall: 'An untracked file is not automatically part of the next commit.', related: ['git add README.md', 'git remote -v'],
    },
    'clone-example': {
        use: 'Get a local working copy of DevSearch from the public repository.',
        check: 'git -C devsearch-practice remote get-url origin', expected: repo,
        advanced: 'The optional last argument chooses the local directory. Cloning sets up remote-tracking branches as well as the working files.',
        pitfall: 'Pick an unused folder name. A nonempty destination is not a safe place to clone.', resources: links,
        related: ['git remote -v', 'git remote get-url origin'],
    },
};

const cssHover = 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:hover';
const cssFocus = 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:focus-visible';
const capability = 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/hover';
const hoverSources = [['MDN · :hover', cssHover], ['MDN · :focus-visible', cssFocus], ['MDN · Does the device support hover?', capability]];
const hover = {
    summary: 'Change the appearance of a button when the pointer is over it, without a click.',
    use: 'Highlight the Save button in a notes app while keeping the label visible on touchscreens.',
    parts: [['.save', 'Select an element with class="save".'], [':hover', 'Match it while the pointer is over it. No space goes before the colon.'], ['background-color', 'Set the fill while the rule matches.']],
    preview: '.save:hover { background-color: #087557; }',
    example: `<button class="save" type="button">Save note</button>
<style>
  .save {
    background-color: #334997;
    color: white;
    border: 0;
    border-radius: 8px;
    padding: 10px 18px;
  }
  .save:hover { background-color: #087557; }
  .save:focus-visible {
    outline: 3px solid #172b46;
    outline-offset: 4px;
  }
</style>`,
    setup: 'Paste this HTML into a practice page. Hover over the button, then move away and press Tab to focus it.',
    expected: 'The blue button turns green on hover. Keyboard focus adds a dark outline. This demo changes appearance only.',
    advanced: 'The :hover selector tests an element’s state. The hover media feature tests the primary input. Put optional pointer effects inside the query, but leave the keyboard rule outside.',
    advancedCode: `@media (hover: hover) {
  .save:hover { background-color: #087557; }
}
.save:focus-visible { outline: 3px solid #172b46; }`,
    pitfall: 'A touchscreen may not hover, or may leave a hover state active after a tap. Never hide the only way to complete a task behind hover.',
    related: ['hover', ':focus-visible', ':active'], resources: hoverSources, demo: 'hover',
};

const lessons = {
    'css-selector-hover-27a700ea31f6': hover,
    'css-descriptor-hover-7a2029b54735': {
        summary: 'Check whether the main input can conveniently hover. For a color change on a button, use the :hover selector.',
        use: 'Add an optional pointer effect without making it a requirement for touch users.',
        example: hover.advancedCode, setup: 'Use this CSS with a button that has the class save.',
        advanced: 'Use any-hover when the question is whether any available pointer can hover, not necessarily the primary one.',
        related: [':hover', 'any-hover', ':focus-visible'], resources: hoverSources,
    },
    'css-selector-focus-visible-70c3950a034a': {
        summary: 'Show which control has keyboard focus, for example when someone presses Tab.',
        example: '.save:focus-visible {\n  outline: 3px solid #172b46;\n  outline-offset: 4px;\n}',
        setup: 'Give a button the class save, then navigate to it with Tab.',
        advanced: 'The browser decides when a visible focus indicator is useful. :focus matches a focused element regardless of that decision.',
        pitfall: 'Do not remove the default outline unless you supply a visible replacement.',
        related: [':focus', ':hover'], resources: hoverSources,
    },
    'css-selector-active-0528479b61b1': {
        summary: 'Give feedback while a button is being pressed.', example: '.save:active { background-color: #243672; }',
        setup: 'Press and hold a button with the class save, then release it.',
        advanced: 'This is a temporary activation state, not a way to store a selected option.', related: [':hover', ':focus-visible'],
    },
    'css-property-place-items-3e8dde948a8f': {
        summary: 'Center a message inside a grid panel.', example: '.panel { display: grid; min-height: 12rem; place-items: center; }',
        setup: 'Put a paragraph inside an element with class="panel".',
        advanced: 'This shorthand sets align-items and justify-items. A flex container does not use justify-items for its main axis.', related: ['align-items', 'justify-content'],
    },
    'css-property-border-radius-acc0a02f6289': {
        summary: 'Round the corners of an avatar or a card.', example: '.avatar { width: 64px; height: 64px; border-radius: 50%; object-fit: cover; }',
        advanced: 'A square becomes a circle with a 50% radius. A non-square image becomes an ellipse.',
    },
    'python-built-in-function-len': {
        summary: 'Count the items in a collection or the characters in a string.', use: 'Check how many characters a username contains before saving it.',
        parts: [['object', 'The string or collection to measure.'], ['/', 'Pass the argument by position, not by keyword. Do not type the slash in the call.']],
        advanced: 'For text, len counts Unicode code points, not the number of encoded bytes. For a dictionary it counts keys.',
        advancedCode: "labels = {'task': 'Read', 'done': False}\nprint(len(labels))  # 2", related: ['str.split', 'range'],
    },
    'python-built-in-type-member-str-split': {
        summary: 'Break a line of text into a list of smaller strings.', example: "tags = 'react,git,css'.split(',')\nprint(tags)",
        expected: "['react', 'git', 'css']", advanced: 'With no separator, runs of whitespace collapse. With an explicit comma, adjacent commas produce an empty field.',
        advancedCode: "print('red,,blue'.split(','))", related: ['str.join', 'len'],
    },
    'javascript-specification-clause-array-prototype-map-4d86601bddd9': {
        summary: 'Make a new array by transforming each item in order.',
        example: "const prices = [10, 20, 30];\nconst sale = prices.map(price => price * 0.8);\nconsole.log(sale);", expected: '[8, 16, 24]',
        advanced: 'The callback needs to return the new value. A block body with braces needs an explicit return.', related: ['Array.prototype.filter()', 'Array.prototype.reduce()'],
    },
    'javascript-specification-clause-array-prototype-filter-6e825bbdbb3a': {
        summary: 'Keep just the items that pass a test.', example: "const marks = [28, 85, 74];\nconsole.log(marks.filter(mark => mark >= 40));", expected: '[85, 74]',
        advanced: 'The new array contains the matching elements. For object elements, the objects themselves are still shared.', related: ['Array.prototype.map()'],
    },
    'react-api-usestate-initialstate-df2f8dc1e7f8': {
        summary: 'Remember a value between renders and update the screen when it changes.',
        example: `import { useState } from 'react';
export default function Likes() {
  const [likes, setLikes] = useState(0);
  return <button onClick={() => setLikes(n => n + 1)}>
    Likes: {likes}
  </button>;
}`,
        setup: 'Render Likes in a React project with JSX support.', expected: 'The count starts at 0 and increases by one per click.',
        advanced: 'Use the updater form when the new value depends on the previous one. React queues updates and applies them on the next render.',
        pitfall: 'Call hooks at the top level of the component, never inside a click handler.', related: ['Apply multiple increments in one event'],
    },
    'numpy:api:function:numpy.array': {
        summary: 'Build a numerical array from a list of values.', example: 'import numpy as np\nprices = np.array([10, 15, 20])\nprint((prices * 2).tolist())',
        expected: '[20, 30, 40]', advanced: 'Multiplying a numerical array scales its elements. Multiplying a Python list by two repeats the list.', related: ['numpy.reshape', 'numpy.size'],
    },
    'pandas:api:function:pandas.read_csv': {
        summary: 'Read a CSV into a table of rows and columns.', example: `from io import StringIO
import pandas as pd
sales = StringIO("item,qty\\ntea,2\\njam,1")
df = pd.read_csv(sales)
print(df['qty'].sum())`,
        expected: '3', advanced: 'Use a path in place of StringIO for a file. Read only the columns you need with usecols for wider tables.', related: ['pandas.DataFrame.head', 'pandas.DataFrame.shape'],
    },
    'sql-sql-command-select-4538cbcc8aa1': {
        summary: 'Read only the rows and columns needed by your app.',
        example: `WITH products(name, stock) AS (
  VALUES ('tea', 3), ('jam', 0)
)
SELECT name FROM products WHERE stock > 0;`,
        expected: 'One row: tea', advanced: 'This PostgreSQL query declares its own sample data. Add ORDER BY when display order matters.',
    },
};

export function lessonFor(item) {
    const [topic, kind, slug] = item.id.split(':');
    if (kind === 'recipe' && ['git', 'github'].includes(topic) && Object.hasOwn(git, slug)) return git[slug];
    return Object.hasOwn(lessons, item.id) ? lessons[item.id] : undefined;
}
