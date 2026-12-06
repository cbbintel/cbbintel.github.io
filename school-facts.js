/* Reviewed facts retain their original reporting periods and definitions. */
window.CBB_SCHOOL_FACTS={
  '150':{
    facts:[['School origins','1838; became Duke University in 1924','https://facts.duke.edu/'],['Undergraduate enrollment','6,525 (fall 2025)','https://facts.duke.edu/'],['Graduate & professional enrollment','10,800 (fall 2025)','https://facts.duke.edu/'],['NCAA men’s championships','5 (1991, 1992, 2001, 2010, 2015)','https://goduke.com/documents/download/2026/3/25/NCAAT_RegionSemi__03-27-26__St_Johns.pdf'],['NCAA men’s Final Fours','18 (through 2025)','https://goduke.com/documents/download/2026/3/25/NCAAT_RegionSemi__03-27-26__St_Johns.pdf'],['Sweet 16 appearances','31 (1975–2026); five earlier final-16 appearances are excluded by this source’s definition','https://goduke.com/documents/download/2026/3/25/NCAAT_RegionSemi__03-27-26__St_Johns.pdf']],
    trivia:'East Campus has housed Duke’s first-year students since 1995.',triviaSource:'https://facts.duke.edu/',checked:'2026-12-06'
  },
  '153':{
    facts:[['Opened to students','1795','https://www.unc.edu/about/'],['Undergraduate enrollment','20,681 (fall 2023; older reported figure)','https://en.wikipedia.org/wiki/University_of_North_Carolina_at_Chapel_Hill'],['Postgraduate enrollment','11,553 (fall 2023; older reported figure)','https://en.wikipedia.org/wiki/University_of_North_Carolina_at_Chapel_Hill'],['NCAA men’s championships','6 (2026–27 record book)','https://goheels.com/documents/download/2026/11/5/2026-27mediaguide_web110526.pdf'],['NCAA men’s Final Fours','21 (2026–27 record book)','https://goheels.com/documents/download/2026/11/5/2026-27mediaguide_web110526.pdf'],['Regional semifinals / Sweet 16s','38 (school’s 2026–27 record-book definition)','https://goheels.com/documents/download/2026/11/5/2026-27mediaguide_web110526.pdf']],
    trivia:'Carolina has reached a national championship game in every decade from the 1940s through the 2020s.',triviaSource:'https://goheels.com/documents/download/2026/11/5/2026-27mediaguide_web110526.pdf',checked:'2026-12-06'
  }
};
(() => {
  const U=CBBUI,id=new URLSearchParams(location.search).get('id'),data=CBB_SCHOOL_FACTS[id],host=document.getElementById('school');if(!host)return;
  host.append(U.el('h3','School facts & basketball history'));
  if(!data){host.append(U.el('p','Enrollment, founding dates and tournament history have not yet been verified for this school. Missing facts are not treated as zero.','note'));return;}
  host.append(U.table(['Fact','Reported value','Source'],data.facts.map(([label,value,url])=>{const a=U.el('a','Source');a.href=url;return [label,value,a];})),U.el('p','Reporting years and tournament-round definitions vary; use the source’s definitions when comparing schools. Checked '+data.checked+'.','note'));
  const p=U.el('p',data.trivia+' '),a=U.el('a','Source');a.href=data.triviaSource;p.append(a);host.append(p);
})();
