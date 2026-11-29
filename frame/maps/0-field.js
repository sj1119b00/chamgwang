PF.regionMaps.register(0, 'field', {
  "name": "관제실 격리 회선",
  "biome": "control",
  "relief": {
    "seed": 427, "foundation":{"level":0,"grade":0.019},
    "elevations":{"O":10,"X":-65,"Y":-245,"A":4,"B":-250,"C":-420,"M":85,"K":-310,"G":-455},
    "mesas":[],
    "cuttings":[[-1300,-2860,0.90,0.436,1220,345,340],[520,-4680,0.79,-0.613,940,345,385]],
    "pads":[[0,0,570,350,10],[565,-770,440,355,-85],[-2760,-1800,480,340,4],
      [2990,-3800,540,345,-250],[-800,-5200,480,315,-420],[-3200,-3300,560,380,85],
      [1800,-5600,580,375,-310],[400,-6600,550,420,-455]],
    "wells":[[565,-770,321,186,205]],
    "solids":[[565,-770,346,205,0]]
  },
  "installation":{
    "core":[565,-770],
    "raceways":[
      [[-780,115],[-770,246],[-300,260],[300,248],[526,57],[655,-329],[866,-430],[943,-693],[955,-1208],[1190,-1262]],
      [[902,-883],[1050,-1263],[1023,-2000],[1438,-2260],[1820,-2740],[1900,-3120]],
      [[-3164,-3510],[-2800,-3640],[-2300,-3615],[-1640,-3850],[-1100,-3910]],
      [[1460,-5830],[1990,-6040],[1970,-6350],[1340,-6540],[1110,-7080]]
    ],
    "runs":[
      {"mesh":"PressureWall","start":[585,-1400],"yaw":0,"count":2,"spacing":710,"scale":59,"foot":[345,45]},
      {"mesh":"PressureWall","start":[1450,-920],"yaw":1.5708,"count":3,"spacing":710,"scale":59,"foot":[345,45]},
      {"mesh":"PressureWall","start":[-1840,245],"yaw":1.5708,"count":2,"spacing":680,"scale":56,"foot":[327,43]},
      {"mesh":"PressureWall","start":[-4250,-2130],"yaw":1.5708,"count":2,"spacing":674,"scale":56,"foot":[329,42]},
      {"mesh":"PressureWall","start":[3760,-3490],"yaw":1.5708,"count":3,"spacing":674,"scale":56,"foot":[329,42]},
      {"mesh":"PressureWall","start":[-2370,-5560],"yaw":0,"count":2,"spacing":674,"scale":56,"foot":[329,42]},
      {"mesh":"PressureWall","start":[2090,-5890],"yaw":0,"count":2,"spacing":674,"scale":56,"foot":[329,42]},
      {"mesh":"PressureWall","start":[-1780,-7380],"yaw":1.5708,"count":3,"spacing":780,"scale":65,"foot":[380,48]},
      {"mesh":"PressureWall","start":[2500,-7380],"yaw":1.5708,"count":3,"spacing":780,"scale":65,"foot":[380,48]},
      {"mesh":"PressureWall","start":[-1480,-9030],"yaw":0,"count":6,"spacing":700,"scale":59,"foot":[345,45]},
      {"mesh":"RelayRack","start":[-840,85],"yaw":0.12,"count":3,"spacing":160,"scale":53,"foot":[65,39]},
      {"mesh":"RelayRack","start":[-3610,-3560],"yaw":0,"count":4,"spacing":155,"scale":53,"foot":[65,39]},
      {"mesh":"RelayRack","start":[1590,-5860],"yaw":0.12,"count":3,"spacing":148,"scale":52,"foot":[63,37]},
      {"mesh":"TransferBus","start":[1870,-2850],"yaw":1.5708,"count":3,"spacing":622,"scale":62},
      {"mesh":"TransferBus","start":[-1640,-3850],"yaw":0,"count":2,"spacing":622,"scale":62}
    ]
  },
  "sites": {"O": [0, 0], "A": [-28, -18], "B": [30, -38], "C": [-8, -52], "M": [-32, -33], "K": [18, -56], "G": [4, -66], "X": [0, -18], "Y": [0, -38]},
  "paths": ["O X A M Y", "X Y B K G", "Y C G", "M C"],
  "terrain": [[17, -20, 6, 8], [-15, -38, 4, 5], [-32, -54, 8, 5]],
  "mode": "isolate",
  "service": {
    "kind":"circuit","id":"annexInterlock","reward":240,
    "sites":{"feeder":[-530,-500],"selector":[-1080,-780],"vault":[-1750,-1210]},
    "gate":[-1680,-1075],"beam":[[-1270,-1000],[-1450,-835]],
    "phases":["격리 계전기","잔류 신호 축전기","기억 분리 단자"]
  },
  "stations": ["격리 계전기", "잔류 신호 축전기", "기억 분리 단자"],
  "campStructures": [[2, 1], [4, 3]],
  "shelters": ["폐쇄 회선실", "격리 준비실"],
  "logs": ["비상 회선은 마지막까지 사람이 직접 끊게 되어 있다.", "기억의 파형을 걸러 내면 레온과 그를 붙든 것이 따로 보인다."],
  "extent": [-50, 50, -93, 7]
});
