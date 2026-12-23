// A small illustrated panorama of the Hương or Hàn river.
function repeat(n, draw) {
  return Array.from({ length: n }, (_, i) => draw(i)).join("");
}
function tower() {
  return `<g transform="translate(944 157)">
  <path fill="#484877" d="M-31 0v-4h5v-5h52v5h5v4z"/>
  ${repeat(
    7,
    (
      i,
    ) => `<g transform="translate(0 ${-7 - i * 17 + i * i * 0.4}) scale(${1 - i * 0.079})">
    <path fill="#9d5372" d="M-21 0l1-20h40l1 20z"/><path fill="#603d67" d="M-21 0l1-20h9V0z"/>
    <path fill="#f08966" d="M11 0v-20h9l1 20z"/><path fill="#c56864" d="M-10 0v-20h20V0z"/>
    <path fill="#3d385c" d="M-5 0v-9a5 5 0 0 1 10 0v9zM-17 -4v-7h3v7zm31 0v-7h3v7z"/>
    <path fill="#ffb568" d="M-3 0v-8a3 3 0 0 1 6 0v8z"/>
    <path fill="#443762" d="M-25 1v-3H25v3zM-28-21q6 5 13-2h30q7 7 13 2l-4 5h-48z"/>
    <path fill="none" stroke="#efa462" stroke-width="1.6" d="M-28-22q6 5 13-2h30q7 7 13 2"/>
  </g>`,
  )}
  <path fill="#483961" d="M-15-108l15-7 15 7zM-2-114l2-14 2 14z"/><circle cy="-118" r="2.4" fill="#a74952"/>
  </g>`;
}
function dragon() {
  return `<g fill="#667bb4">${repeat(16, (i) => `<rect x="${756 + i * 27}" y="${147 - ((27 * i + i * i) % 54)}" width="${17 + (i % 7)}" height="70" rx="1"/>`)}
  <path fill="#5366a3" d="M930 154V98l13-21 12 21v56zm-55 0V80l11-7v81zm213 0V70h25v84z"/>
  <g stroke="#ffcca3" stroke-width="2" stroke-dasharray="3 5">${repeat(17, (i) => `<path d="M${802 + i * 18} 130v29"/>`)}</g></g>
  <g transform="translate(730 150)">
    <path d="M-10 0H480" stroke="#344572" stroke-width="6"/>
    ${repeat(
      3,
      (i) => `<g transform="translate(${i * 140} 0)">
      <path fill="none" stroke="#dc7950" stroke-width="13" d="M0 2Q70 -93 140 2"/>
      <path fill="none" stroke="#ffbf52" stroke-width="10" d="M0 0Q70 -96 140 0"/>
      <path fill="none" stroke="#ffebac" stroke-width="2" d="M0 -5Q70 -101 140 -5"/>
      ${repeat(13, (j) => `<path stroke="#963f46" opacity=".65" d="M${(j + 1) * 10} 0v${-((j + 1) / 14) * (1 - (j + 1) / 14) * 176}"/>`)}
      <path fill="#324373" d="M-12 0h24v6H8v14H-8V6h-4z"/></g>`,
    )}
    <path fill="#ffaf35" d="M4 3Q-18 -39-37-52l23-1-20-15-9 7-23-4-11 10 21 6-9 7 14 2L-18-9z"/>
    <path fill="#9b4539" d="M-44-60l-15 1 9 3z"/>
  </g>`;
}
function boat() {
  return `<g transform="translate(803 186)">
    <path stroke="#45588b" d="M-54 -18l20 25"/><path d="M-45 -2Q-5 2 48 -5L37 1H-32z" fill="#36375d"/>
    <path d="M-19 -2v-12h42v11z" fill="#674367"/><path d="M-17 -2v-10h39v9z" fill="#ffcb8c"/>
    <path d="M-25 -12l7 -5h40l7 4z" fill="#b55250"/><path d="M-8 -2v-11M3 -2v-11M14 -2v-11" stroke="#4b3c59" stroke-width="2"/>
    <path d="M-36-3l2-9h6l2 9M-39-12l8-5 7 5z" fill="#49416a"/>
    <path d="M-64 4H41m-78 4h46m-23 3h35" stroke="#5c72a8" stroke-width="1.3" opacity=".8"/>
  </g>`;
}
function scene(hue) {
  const colors = hue
    ? [
        "#ebedff",
        "#abaef1",
        "#ffdfce",
        "#b6b9ef",
        "#8f95d7",
        "#646cb1",
        "#405493",
        "#253665",
      ]
    : [
        "#e3f5ff",
        "#89caef",
        "#ffead6",
        "#94c6e3",
        "#64a8d1",
        "#448aaa",
        "#236692",
        "#1d456d",
      ];
  const trees = (n, x, y, w, fill) =>
    `<g fill="${fill}">${repeat(n, (i) => `<circle cx="${x + (w * i) / n}" cy="${y - ((i * 47) % 17)}" r="${7 + ((i * 17) % 12)}"/>`)}</g>`;
  return `<svg aria-hidden="true" viewBox="0 0 1200 214" preserveAspectRatio="xMaxYMid slice">
  <defs>
    <linearGradient id="sky" x2="0" y2="1"><stop stop-color="${colors[1]}"/><stop offset=".68" stop-color="${colors[2]}"/></linearGradient>
    <linearGradient id="water" x2=".8" y2=".25"><stop stop-color="${colors[3]}"/><stop offset=".65" stop-color="#ffe0cb"/><stop offset="1" stop-color="${colors[4]}"/></linearGradient>
    <linearGradient id="veil"><stop offset=".18" stop-color="${colors[0]}"/><stop offset=".4" stop-color="${colors[0]}" stop-opacity=".94"/><stop offset=".66" stop-color="${colors[0]}" stop-opacity="0"/></linearGradient>
    <linearGradient id="sun" x2="0" y2="1"><stop stop-color="#fff4c1"/><stop offset="1" stop-color="#ffb073"/></linearGradient>
    <path id="cloud" d="M0 0q14-5 28-4 17-19 40-3 8-6 21 3l24 4z"/>
  </defs>
  <path fill="url(#sky)" d="M0 0h1200v214H0z"/>
  <circle cx="855" cy="84" r="41" fill="url(#sun)"/>
  <g fill="white" opacity=".76"><use href="#cloud" transform="translate(743 45) scale(.72)"/><use href="#cloud" transform="translate(1055 64) scale(1.2 .85)"/><use href="#cloud" x="638" y="84"/><use href="#cloud" transform="translate(823 93) scale(.8 .45)"/></g>
  <g stroke="#fff" stroke-linecap="round" opacity=".65"><path stroke-width="3" d="M720 50h46m76 49h70m171-29h77M584 89h108"/><path d="M773 50h17m334 25h62m-381 24h27"/></g>
  <path fill="${colors[3]}" d="M0 138L431 91l119 18 82-23 44 16 67-9 63 23 53-7 45 13 103-34 30 4 20-9 49 5 94-21v105H0z"/>
  <path fill="${colors[4]}" d="M0 146L500 94l87 24 30-5 49 7 65-15 46 10 67 22 33-10 70 3 56-14 49-16 31 3 67-26 50-7v95H0z"/>
  <path fill="${colors[5]}" d="M0 156l530-47 111 19 14 6 60 5 90 20 102-10 88-23 32 1 48-17 60-9 65-24v90H0z"/>
  <path fill="url(#water)" d="M0 157h1200v57H0z"/>
  ${repeat(80, (i) => `<rect x="${490 + ((i * 231) % 713)}" y="${159 + ((i * 29) % 57)}" width="${6 + ((i * 157) % 58)}" height="${1 + (i % 2)}" fill="${i % 5 ? "white" : colors[5]}" opacity=".${(i % 4) + 2}" rx="2"/>`)}
  ${hue ? trees(33, 973, 142, 245, colors[6]) + trees(11, 888, 161, 155, colors[6]) + tower() : dragon()}
  <path d="M873 163q60-7 102-9c32-4 60-1 105-22l120-9v42z" fill="${colors[6]}"/>
  ${trees(18, 991, 161, 235, colors[7])}
  <path d="M954 170q84-27 246-25v38l-106-11z" fill="${colors[7]}"/>
  ${trees(10, 1134, 137, 90, colors[7])}
  ${boat()}
  <g fill="none" stroke="#47507e" stroke-width="1.8" stroke-linecap="round">
    <path d="M1017 45q5 0 8 4 0-4 6-7m7-5q4 0 6 3 2-4 6-5M818 71q4-2 7 1 2-4 5-4"/>
  </g>
  <path fill="url(#veil)" d="M0 0h1200v214H0z"/>
  <path class="flight-path" d="M455 149C541 89 588 139 625 83S544 65 599 89Q641 107 708 53" stroke="#6165aa" stroke-width="1.8" stroke-dasharray="6 6" stroke-linecap="round" fill="none" opacity=".75"/>
  <g class="flight-path" transform="translate(719 48) rotate(14)" fill="#4047a0"><path d="M-14 8l-9-5 4-3 11 2 10-11-21-8 5-4 25 4q10-12 15-9 4 5-9 16l4 24-5 5-8-21-11 10 2 11-4 3-5-9-5 1z"/></g>
  </svg>`;
}
