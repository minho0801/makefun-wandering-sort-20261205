// Original clue pairs and the one-tile transfer rule.
const Edition = (() => {
  const pages = [
    { left:'PLATE', right:'EAR', answers:['LATE','PEAR'], clues:['Arriving after the bell','Orchard fruit with a narrow neck'] },
    { left:'CROWN', right:'BED', answers:['CROW','BEND'], clues:['Black bird with a raspy call','A curve in the road'] },
    { left:'BRAND', right:'FOG', answers:['BAND','FROG'], clues:['Group playing onstage','Pond jumper that croaks'] },
    { left:'SHORE', right:'CAT', answers:['SHOE','CART'], clues:['One of a pair worn on your feet','Wheeled basket for groceries'] },
    { left:'PAINT', right:'BET', answers:['PINT','BEAT'], clues:['Two cups, measured together','Pulse a drummer keeps'] },
    { left:'SCARE', right:'PLAN', answers:['SCAR','PLANE'], clues:['Mark left by a healed cut','Aircraft with fixed wings'] },
  ];

  function transfer(page, tile, gap) {
    if (!Number.isInteger(tile) || tile < 0 || tile >= page.left.length ||
        !Number.isInteger(gap) || gap < 0 || gap > page.right.length) return null;
    const letter = page.left[tile];
    return [page.left.slice(0,tile)+page.left.slice(tile+1),
      page.right.slice(0,gap)+letter+page.right.slice(gap)];
  }

  function match(page, words) {
    return words.map((word,side)=>word===page.answers[side]);
  }

  return {pages, transfer, match, maxErrors:3};
})();
