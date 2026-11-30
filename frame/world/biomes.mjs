import {deckMaterial} from './deck-material.mjs';
import {avonPaving} from './avon-material.mjs';
import {creditMarble} from './credit-marble.mjs';
import {fallenPaving} from './avon-ruins-ground.mjs?v=29';
import {darknetPaving} from './darknet-material.mjs?v=3';

export const biomes={
  albanyTerminus:{
    grainSize:264,sky:0x435563,skylight:0xb4cbd9,bounce:0x786e64,sun:0xc6d6df,
    exposure:1.08,sunIntensity:1.26,skyIntensity:1.19,
    loadGround:async()=>(await import('./albany-paving.mjs?v=3')).albanyGround,
    loadLayers:async()=>[(await import('./albany-terminus.mjs?v=3')).createAlbanyTerminus]
  },
  distributionTunnels:{
    indoor:true,floor:'control_deck',floorTint:0x9a9890,sky:0x0a0e13,skylight:0xc9d9e2,bounce:0x5d6664,sun:0xffdab0,
    exposure:1.17,sunIntensity:1.46,skyIntensity:1.36,
    loadGround:async()=>(await import('./secret-interiors.mjs')).roomFloor,
    loadLayers:async()=>[(await import('./secret-interiors.mjs')).secretInterior]
  },
  evacuationShelter:{
    indoor:true,floor:'monastery_stone_floor',floorTint:0xc2b9a2,sky:0x0c1214,skylight:0xc0d7d9,bounce:0x718279,sun:0xffd6a4,
    exposure:1.18,sunIntensity:1.65,skyIntensity:1.41,
    loadGround:async()=>(await import('./secret-interiors.mjs')).roomFloor,
    loadLayers:async()=>[(await import('./secret-interiors.mjs')).secretInterior]
  },
  reclaimNursery:{
    floor:'mud_forest',face:'mossy_stone_wall',grainSize:420,soilTint:[.88,1.14,.91],
    sky:0x899b99,skylight:0xdce8ec,bounce:0x808471,sun:0xffdfac,
    exposure:1.20,sunIntensity:2.60,skyIntensity:1.48,
    loadLayers:async()=>[(await import('./reclaim-nursery.mjs')).createNursery]
  },
  genesisVillage:{
    groundMaterial:deckMaterial,grainSize:560,sky:0x97aebc,skylight:0xc6eaff,bounce:0x96a3ae,sun:0xffecd6,
    fog:{color:0xa4b8c7,near:11000,far:15200},exposure:1.27,sunIntensity:2.28,skyIntensity:1.66,
    loadLayers:async()=>[(await import('./relay-villages.mjs')).relayVillage]
  },
  controlVillage:{
    indoor:true,groundMaterial:deckMaterial,grainSize:490,sky:0x26313b,skylight:0xbed9ec,bounce:0x797c80,sun:0xe4e3cf,
    exposure:1.13,sunIntensity:1.56,skyIntensity:1.35,
    loadLayers:async()=>[(await import('./relay-villages.mjs')).relayVillage]
  },
  wireMarket:{
    groundMaterial:darknetPaving,grainSize:505,sky:0x20182a,skylight:0xc2bbec,bounce:0x88619d,sun:0xf1cedc,
    exposure:1.15,sunIntensity:1.50,skyIntensity:1.64,
    loadLayers:async()=>[(await import('./lost-city-villages.mjs')).createLostCityVillage]
  },
  emptyChairs:{
    groundMaterial:fallenPaving,grainSize:685,sky:0x8d7179,skylight:0xe4d1d1,bounce:0xa18481,sun:0xffdcbb,
    exposure:1.17,sunIntensity:2.00,skyIntensity:1.53,
    loadLayers:async()=>[(await import('./lost-city-villages.mjs')).createLostCityVillage]
  },
  creditVillage:{
    groundMaterial:creditMarble,pavedStreets:true,grainSize:530,sky:0xa6b8bc,skylight:0xd9e7ea,bounce:0xb8a882,sun:0xffe5af,
    exposure:1.2,sunIntensity:2.35,skyIntensity:1.65,
    loadLayers:async()=>[(await import('./credit-village.mjs')).createCreditVillage]
  },
  anarchyVillage:{
    floor:'red_sand',face:'cliff_side',grainSize:710,sky:0xbea19a,skylight:0xe7dcd3,bounce:0xa88777,sun:0xffdcc2,
    fog:{color:0xb99a90,near:10900,far:15100},exposure:1.18,sunIntensity:2.5,skyIntensity:1.52,
    loadLayers:async()=>[(await import('./assembly-villages.mjs')).assemblyVillage]
  },
  eliteVillage:{
    groundMaterial:creditMarble,grainSize:605,sky:0xbfc6d9,skylight:0xf0f3ff,bounce:0xb7acc4,sun:0xffedda,
    fog:{color:0xb5b8ce,near:10800,far:15200},exposure:1.19,sunIntensity:2.5,skyIntensity:1.64,
    loadLayers:async()=>[(await import('./assembly-villages.mjs')).assemblyVillage]
  },
  creditPort:{
    groundMaterial:creditMarble,pavedStreets:true,bondedQuays:true,grainSize:510,sky:0xaac3c9,skylight:0xd5e9f0,bounce:0xb6a887,sun:0xffe1a3,
    fog:{color:0xa4bbc3,near:10600,far:14800},exposure:1.22,sunIntensity:2.42,skyIntensity:1.64,
    loadLayers:()=>Promise.all([
      import('./credit-port.mjs'+new URL(import.meta.url).search).then(m=>m.createCreditPort),
      import('./credit-wheelway.mjs').then(m=>m.creditWheelway),
      import('./customs-quay.mjs').then(m=>m.customsQuay),
      import('./guild-receiving-hall.mjs').then(m=>m.guildReceivingHall),
      import('./merchant-quarter.mjs').then(m=>m.merchantQuarter),
      import('./merchant-street.mjs').then(m=>m.merchantStreet)
    ])
  },
  daintree:{
    floor:'mud_forest',face:'mossy_stone_wall',groundCover:'forest_leaves_02',grainSize:430,soilTint:[.84,1.13,.98],
    sky:0x758987,skylight:0xe1f3ed,bounce:0x829781,sun:0xffedcd,
    exposure:1.22,sunIntensity:2.62,skyIntensity:1.78,
    loadLayers:()=>Promise.all([
      import('./daintree.mjs').then(m=>m.createDaintree),
      import('./reclaim-headworks.mjs').then(m=>m.reclaimHeadworks)
    ])
  },
  elite:{
    galleryStyle:'royal',sky:0xacb2c9,skylight:0xedf1ff,bounce:0xb2adc7,sun:0xffeed6,
    fog:{color:0xa2aac5,near:10850,far:14300},
    exposure:1.23,sunIntensity:2.60,skyIntensity:1.7,
    loadGround:async()=>(await import('./gallery-ground.mjs'+new URL(import.meta.url).search)).galleryGround,
    loadLayers:()=>Promise.all([
      import('./district-art.mjs').then(m=>m.districtArt),
      import('./gorge-air.mjs').then(m=>m.gorgeAir),
      import('./under-court.mjs').then(m=>m.underCourt),
      import('./lower-borough.mjs').then(m=>m.lowerBorough),
      import('./witness-chancery.mjs').then(m=>m.witnessChancery),
      import('./witness-cloister.mjs'+new URL(import.meta.url).search).then(m=>m.witnessCloister),
      import('./witness-optics.mjs'+new URL(import.meta.url).search).then(m=>m.witnessOptics),
      import('./folio-clerks.mjs').then(m=>m.folioClerks),
      import('./phase-archive.mjs').then(m=>m.createPhaseArchive)
    ])
  },
  anarchy:{
    galleryStyle:'foundry',sky:0xb59288,skylight:0xe8e4de,bounce:0xb49180,sun:0xffdfbe,
    fog:{color:0xb2928d,near:11080,far:15300},
    exposure:1.18,sunIntensity:2.52,skyIntensity:1.32,
    loadGround:async()=>(await import('./gallery-ground.mjs')).galleryGround,
    loadLayers:()=>Promise.all([
      import('./district-art.mjs').then(m=>m.districtArt),
      import('./gorge-air.mjs').then(m=>m.gorgeAir),
      import('./geology.mjs').then(m=>m.createGeology),
      import('./anarchy-canyon.mjs').then(m=>m.anarchyCanyon),
      import('./ashchain-ropeway.mjs').then(m=>m.ashchainRopeway),
      import('./foundry-yard.mjs').then(m=>m.foundryYard),
      import('./anarchy-gatehouse.mjs').then(m=>m.anarchyGatehouse),
      import('./anarchy-registry.mjs').then(m=>m.anarchyRegistry),
      import('./anarchy-castline.mjs').then(m=>m.anarchyCastline)
    ])
  },
  darknet:{
    groundMaterial:darknetPaving,grainSize:575,sky:0x19132f,skylight:0xacc0fc,bounce:0x8e54b3,sun:0xf1d1da,
    exposure:1.13,sunIntensity:1.72,skyIntensity:1.55,
    loadLayers:()=>Promise.all([
      import('./darknet.mjs'+new URL(import.meta.url).search).then(m=>m.createDarknet),
      import('./darknet-post-house.mjs'+new URL(import.meta.url).search).then(m=>m.darknetPostHouse),
      import('./market-ventilation.mjs'+new URL(import.meta.url).search).then(m=>m.marketVentilation)
    ])
  },
  avon:{
    groundMaterial:fallenPaving,grainSize:770,sky:0x79585f,skylight:0xd7d2e0,bounce:0x868494,sun:0xffd9bb,
    fog:{color:0x99858c,near:11120,far:15600},
    exposure:1.20,sunIntensity:2.10,skyIntensity:1.54,
    loadLayers:()=>Promise.all([
      import('./avon.mjs'+new URL(import.meta.url).search).then(m=>m.createAvon),
      import('./avon-storm-hatch.mjs').then(m=>m.avonStormHatch)
    ])
  },
  control:{
    indoor:true,groundMaterial:deckMaterial,grainSize:630,
    sky:0x171e26,skylight:0xa9c6df,bounce:0x727c80,sun:0xd4dfe8,
    exposure:1.02,sunIntensity:1.15,skyIntensity:.94,
    loadLayers:()=>Promise.all([
      import('./induction-hall.mjs').then(m=>m.createControlHall),
      import('./facility-services.mjs').then(m=>m.createFacilityServices),
      import('./circuit-art.mjs').then(m=>m.createCircuitArt)
    ])
  },
  pilbara:{
    floor:'red_sand',face:'cliff_side',grainSize:715,researchBank:true,
    sky:0xceb59d,skylight:0xdceaff,bounce:0xba9684,sun:0xffebd2,
    exposure:1.19,sunIntensity:2.85,skyIntensity:1.80,
    loadLayers:()=>Promise.all([
      import('./quarry-art.mjs').then(m=>m.createQuarryArt),
      import('./genesis-research.mjs').then(m=>m.genesisResearch),
      import('./intake-works.mjs').then(m=>m.intakeWorks),
      import('./intake-apparatus.mjs').then(m=>m.intakeApparatus),
      import('./transport-art.mjs').then(m=>m.createTransportArt),
      import('./discharge.mjs').then(m=>m.createDischarge),
      import('./geology.mjs').then(m=>m.createGeology),
      import('./haul-tracks.mjs').then(m=>m.createTracks)
    ])
  }
};
