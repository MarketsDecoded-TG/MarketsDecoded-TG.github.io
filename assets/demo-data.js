// Fictional, illustrative quotes; not actual OddsLink data.
(() => {
  const mk=(id, away, home, sport, a, b, kind, point) => {
    const names=kind==="totals"?["Over","Under"]:[away,home];
    const points=kind==="totals"?[point,point]:kind==="spreads"?[point,-point]:[undefined,undefined];
    function book(key,title,prices){return {key,title,markets:[{key:kind,outcomes:names.map((name,i)=>({name,price:prices[i],...(points[i]===undefined?{}:{point:points[i]})}))}]}}
    return {id,away_team:away,home_team:home,sport_key:sport,commence_time:null,bookmakers:[book("draftkings","DraftKings",[a,1.74]),book("fanduel","FanDuel",[1.79,b]),book("betmgm","BetMGM",[1.91,1.91])]}
  };
  window.DEMO_ODDS=[
    mk("demo1","Pittsburgh Steelers","Baltimore Ravens","nfl",2.12,2.05,"h2h"),
    mk("demo2","Boston Celtics","New York Knicks","nba",2.08,2.03,"h2h"),
    mk("demo3","Dallas Mavericks","Denver Nuggets","nba",2.04,2.02,"spreads",3.5),
    mk("demo4","New Jersey Devils","New York Rangers","nhl",2.15,2.02,"totals",5.5),
    mk("demo5","Buffalo Bills","Miami Dolphins","nfl",1.93,1.93,"h2h")
  ];
})();
