PF.regionMaps.register(2, 'field', {
  "name": "화물 저울 부두",
  "biome":"creditPort",
  "relief":{
    "seed":214,"cacheNavEdges":true,"foundation":{"level":64,"grade":-0.008},
    "elevations":{"O":194,"A":84,"B":108,"C":138,"M":174,"K":187,"G":216,"X":114,"Y":126,"Z":149},
    "mesas":[],"cuttings":[],"pads":[[0,0,530,300,194],[-600,-490,340,195,152],[-1080,-750,360,180,169]],
    "solids":[[-698,-820,204,80,0],[-1130,-820,190,79,0],[160,-1540,160,80,0],[1630,-1470,125,83,0],
      [1133.8,-1214.5,13,7.54,0],[1167.4,-1173.7,13,7.54,0],[1205,-1211,29,12.76,0],
      [1110,-1217,18,7.25,0],[1246,-1209,11.5,6.38,0]],
    "basins":[[880,-900,602,357,-250],[1120,-3090,660,380,-180],[-1530,-4800,620,370,-155]],
    "spans":[[880,-746,738,94,74],[1120,-3060,816,106,125],[-1530,-4850,768,99,157]]
  },
  "port":{
    "lighterBerth":{"id":"guildPilotLanterns","winch":[1110,-1247],"receipt":[1306,-1214],"hoistSeconds":12,"reward":105},
    "merchantQuarter":{
      "types":{"Chandlery":[480,240],"PackingHouse":[320,230],"BondedWarehouse":[448,260],"GuildLoft":[352,225]},
      "blocks":[
        ["ropewalk",-1080,-1388,[["canvas-shop","PackingHouse"],["ship-chandler","Chandlery"]]],
        ["exchange",328,-1570,[["bond-clerks","GuildLoft"],["scale-passage","BondedWarehouse"],["packet-house","PackingHouse"]]],
        ["east-quay",1995,-1580,[["sail-loft","GuildLoft"]]],
        ["north-west",-708,-1932,[["tally-office","GuildLoft"],["lantern-makers","Chandlery"]]],
        ["north-exchange",508,-1932,[["tarpaulin-house","PackingHouse"],["shippers-hall","GuildLoft"],["dry-goods","BondedWarehouse"]]],
        ["north-east",1770,-1948,[["rope-stores","PackingHouse"],["provisioners","Chandlery"]]]
      ],
      "crossStreet":[-840,2580,-1815,84],"dispatchWire":[[-543,-1838],[515,-1838],[1555,-1838]],
      "passage":{"id":"scale-passage","clearWidth":168,"shutterInset":12,"gateTravel":210,"liftSeconds":2.15}
    },
    "receivingHall":{"id":"bondedReceivingHall","anchor":[880,-1257],"low":82,"high":398,"reward":145,"liftSeconds":5.6,
      "car":[96,96],"apron":[-620,515,-130,190],"gallery":[-620,-96,-132,156],
      "lowerCall":[155,0],"upperCall":[-145,0],"stampDesk":[-485,65],"lowerDesk":[302,58],
      "slip":{"start":[-410,-40],"end":[-698,-301],"half":82,"landingHeight":72.66},
      "piers":[[-590,-107,20,24],[-372,-107,20,24],[-156,-107,20,24]],"rear":[-355,205,260,43],
      "masts":[[-107,-105,12,14],[-107,105,12,14],[107,-105,12,14],[107,105,12,14]],"counterweight":[18,122,39,12],
      "refuge":[172,0,212]},
    "arcades":[[-1125,-800,5,-.15],[-1730,-485,3,-.48],[-1590,-2440,5,0],[-1400,-3570,4,0],[1570,-5020,4,0],[-3000,-5850,4,0],[-1630,-7160,5,0]],
    "orbits":[[-620,-404,1],[-2700,-2630,.87],[2440,-4430,1.12],[-550,-6150,.97]],
    "warehouses":[[155,-1535,2],[1622,-1480,2],[2000,-3400,3],[-1120,-5380,3],[2500,-2340,3]],
    "jibs":[[580,-825,0],[1738,-3300,2.8],[-2240,-5060,.17]],
    "belt":[[-632,-595],[132,-595]],
    "ship":[1352,-1080],
    "trees":[[-890,-285],[-405,-440],[-1122,-526],[-1420,-1210],[-2010,-2530],[2030,-3070],[2430,-4740],[-1560,-5920],[-528,135],[570,-230]],
    "stalls":[[-550,70,.19],[-900,200,-.22],[670,260,-.28],[770,-135,.08],[-1290,-550,.12],[1890,-1130,-.21]],
    "landmarks":[["Witness",-825,-551,65,.23],["Witness",-367,-727,59,-.22],["NeedleTower",1550,-460,59,.2],["NeedleTower",1560,-1330,67,.12],["NeedleTower",1860,-1660,76,.21],["NeedleTower",-1770,-2680,52,-.2],["Witness",-1540,-5420,61,.12]]
  },
  "service":{"kind":"freight","id":"guildSortingBerth","reward":215,
    "sites":{"manifest":[-395,-244],"sorter":[110,-510],"delivery":[1570,-780],"west":[212,-1080],"east":[1528,-1080]},
    "ferry":{"west":[408,-1080],"east":[1352,-1080],"deck":-124,"seconds":7.2},
    "priority":1,"cargo":["계측 황동","청색 봉인","철도 부품"],"transferTime":6.8},
  "sites": {"O": [0, 0], "A": [30, -13], "B": [-30, -30], "C": [23, -46], "M": [38, -28], "K": [-26, -51], "G": [-12, -64], "X": [30, -30], "Y": [-4, -30], "Z": [-4, -46]},
  "paths": ["O A X M", "X Y B K G", "Y Z C", "Z G", "C M"],
  "terrain": [[2, -14, 9, 4], [-18, -39, 5, 4], [21, -57, 7, 5]],
  "mode": "freight",
  "stations": ["출고 계량소", "서부 하역대", "성채 정산소"],
  "campStructures": [[2, 0], [3, 5]],
  "shelters": ["화물 검수소", "도선 조합"],
  "logs": ["화물 한 상자에 세 장의 증서가 따라붙었다.", "가장 무거운 창고에는 물건 대신 차용증이 쌓였다."],
  "extent": [-50, 54, -90, 7]
});
