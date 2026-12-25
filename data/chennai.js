/**
 * PulseGrid — curated knowledge dataset (sample / demonstration).
 * Accurate general knowledge about Chennai; NOT live government feeds.
 */
(function (root) {
  "use strict";

  var documents = [
    // ---- Areas ----
    { id: "area-t-nagar", title: "T Nagar — Chennai's shopping heart", category: "area", area: "T Nagar",
      tags: ["shopping", "pondy bazaar", "gn chetty road", "usman road", "silk sarees", "ranganathan street"],
      text: "T Nagar (Thyagaraya Nagar) is Chennai's busiest commercial district, famous for Pondy Bazaar, Ranganathan Street, GN Chetty Road and Usman Road. It is the city's top destination for silk sarees, gold jewellery and festival shopping, especially before Deepavali and Pongal. Crowds and traffic peak in the evenings and on weekends, and parking is scarce, so the Mambalam railway station, T Nagar bus terminus and nearby metro access are popular ways in. The area is dense, largely residential streets wrapped around intense retail corridors, and waterlogging can occur on low-lying stretches during heavy north-east monsoon rain." },
    { id: "area-anna-nagar", title: "Anna Nagar — planned residential hub in the north-west", category: "area", area: "Anna Nagar",
      tags: ["residential", "anna nagar tower", "second avenue", "shanthi colony", "schools"],
      text: "Anna Nagar is a well-planned residential neighbourhood in north-west Chennai, laid out with wide avenues, parks and the iconic Anna Nagar Tower in Tower Park. Second Avenue and Shanthi Colony are its main commercial spines with restaurants, clinics and coaching centres. It is well connected by the Green line metro through Anna Nagar East, Anna Nagar Tower and Thirumangalam stations, and by Poonamallee High Road towards the city centre. Morning and evening peak traffic builds on Second Avenue and at the Thirumangalam junction." },
    { id: "area-adyar", title: "Adyar — river, institutions and the south-east coast", category: "area", area: "Adyar",
      tags: ["adyar river", "theosophical society", "gandhi nagar", "besant nagar", "bridge"],
      text: "Adyar sits on the south bank of the Adyar river in south-east Chennai, known for Gandhi Nagar, the Theosophical Society gardens and a cluster of research institutions. The Adyar bridge and Thiru Vi Ka bridge link it to Mylapore and the city centre, while Lattice Bridge Road connects to Besant Nagar and Thiruvanmiyur. The Adyar estuary and river banks are ecologically sensitive and flood-prone when the river swells during intense monsoon rain. Sardar Patel Road through Adyar carries heavy traffic towards Guindy and the IT corridor." },
    { id: "area-velachery", title: "Velachery — dense suburb with flood history", category: "area", area: "Velachery",
      tags: ["flood", "phoenix marketcity", "mrts", "velachery lake", "100 feet road"],
      text: "Velachery is a dense residential and commercial suburb in south Chennai, anchored by Phoenix MarketCity mall, the Velachery MRTS station and the busy 100 Feet Road. It is one of Chennai's most flood-prone neighbourhoods: low-lying streets near Velachery lake and the Pallikaranai marsh waterlog badly during heavy north-east monsoon rain, as seen in the 2015 floods. The Inner Ring Road and Velachery Main Road carry heavy peak-hour traffic towards Guindy, Adyar and the OMR IT corridor." },
    { id: "area-guindy", title: "Guindy — industrial estate, Kathipara and transport crossroads", category: "area", area: "Guindy",
      tags: ["kathipara", "industrial estate", "anna university", "iit madras", "race course", "metro"],
      text: "Guindy is a major transport and industrial crossroads in south-central Chennai. The Kathipara grade separator, one of India's largest cloverleaf interchanges, links Anna Salai, GST Road, Inner Ring Road and Mount-Poonamallee Road. Guindy Industrial Estate, the Guindy National Park, Anna University and nearby IIT Madras make it a daytime employment and education hub. Both the Blue and Green metro lines pass through the wider Guindy–Alandur area, and traffic around Kathipara and the Guindy railway station peaks sharply in rush hours." },
    { id: "area-tambaram", title: "Tambaram — southern gateway on GST Road", category: "area", area: "Tambaram",
      tags: ["gst road", "railway station", "suburban trains", "sanatorium", "chengalpattu"],
      text: "Tambaram is Chennai's southern gateway, a major suburban railway junction on the Chennai Beach–Chengalpattu line and a key node on GST Road (Grand Southern Trunk Road) towards Chengalpattu, Kanchipuram and the southern districts. Tambaram railway station and the nearby bus terminus handle huge commuter volumes. GST Road through Tambaram, Chromepet and Pallavaram is chronically congested in peak hours, and the area has grown rapidly with residential layouts and colleges." },
    { id: "area-porur", title: "Porur — western suburb and IT growth corridor", category: "area", area: "Porur",
      tags: ["porur lake", "mount poonamallee road", "dlf", "maduravoyal", "western chennai"],
      text: "Porur is a fast-growing western suburb of Chennai around Porur lake, connected by Mount-Poonamallee Road, the Chennai Bypass and the Maduravoyal interchange. Large IT parks, hospitals and apartment complexes have made it a major residential catchment for western and southern employment zones. The Porur junction and Mount-Poonamallee Road see heavy peak traffic, and streets near the lake can waterlog in intense rain. A future metro corridor is planned to improve its rail connectivity." },
    { id: "area-omr", title: "OMR / Sholinganallur — the IT corridor", category: "area", area: "OMR",
      tags: ["it corridor", "sholinganallur", "perungudi", "thiruvanmiyur", "software", "elcot"],
      text: "Old Mahabalipuram Road (OMR), officially Rajiv Gandhi Salai, is Chennai's IT corridor, running from Madhya Kailash in Adyar through Thiruvanmiyur, Perungudi and Sholinganallur towards Siruseri and Mahabalipuram. It hosts major software parks and the ELCOT SEZ at Sholinganallur, drawing hundreds of thousands of tech commuters. Peak-hour congestion is severe around Perungudi, Kandanchavadi and the Sholinganallur junction, and low-lying stretches near the Pallikaranai marsh flood in heavy rain. A metro line along OMR is under construction in Phase 2." },
    { id: "area-mylapore", title: "Mylapore — heritage, temples and the music season", category: "area", area: "Mylapore",
      tags: ["kapaleeshwarar temple", "heritage", "luz", "mylapore tank", "culture"],
      text: "Mylapore is one of Chennai's oldest neighbourhoods, centred on the Kapaleeshwarar Temple and its tank, with heritage streets, markets and sabhas (concert halls). It is the heart of the December Margazhi music season, when Carnatic concerts fill halls across Mylapore and Alwarpet. Luz Corner and Kutchery Road are busy commercial junctions, and the Arubathimoovar festival draws large processions around the temple. Mylapore is close to Marina Beach and well served by MRTS stations at Mundakakanni Amman Koil and Thirumayilai." },
    { id: "area-besant-nagar", title: "Besant Nagar — Elliot's Beach and coastal living", category: "area", area: "Besant Nagar",
      tags: ["elliots beach", "beach", "velankanni church", "ashtalakshmi temple", "coast"],
      text: "Besant Nagar is an upmarket coastal neighbourhood in south-east Chennai, famous for Elliot's Beach, the Velankanni Church and the Ashtalakshmi Temple on the shore. Its grid of avenues, cafes and the beach promenade make it a favourite evening destination, especially on weekends. Sea breeze keeps it slightly cooler than inland areas. During cyclones and storm surges, coastal streets here face wind and sea-water inundation risk, and residents follow official warnings closely." },
    { id: "area-egmore", title: "Egmore — rail hub, museum and central Chennai", category: "area", area: "Egmore",
      tags: ["egmore railway station", "museum", "conemara library", "pantheon road"],
      text: "Egmore is a central Chennai neighbourhood anchored by Chennai Egmore railway station, the southern terminus for many long-distance trains, the Government Museum and Connemara Public Library on Pantheon Road. It sits just south of Chennai Central and Park Town, with hospitals, hotels and government offices nearby. Egmore metro station on the Green line and the suburban station make it a strong interchange. Traffic around the station and Poonamallee High Road junction peaks with train arrivals." },
    { id: "area-perungudi", title: "Perungudi — OMR gateway and marshland edge", category: "area", area: "Perungudi",
      tags: ["omr", "pallikaranai marsh", "dumpsite", "it parks", "flood"],
      text: "Perungudi lies on the OMR IT corridor at the edge of the Pallikaranai marsh, Chennai's largest remaining wetland. It hosts IT parks and dense residential blocks, and its MRTS station connects to Velachery and Chennai Beach. The marsh acts as a natural flood buffer, but encroachment and the Perungudi dumpsite have reduced its capacity, so nearby low-lying streets waterlog in heavy monsoon rain. OMR through Perungudi is a chronic peak-hour bottleneck." },

    // ---- Metro / transit ----
    { id: "metro-blue", title: "Chennai Metro Blue Line — Wimco Nagar to Airport", category: "transit", area: "Chennai",
      tags: ["metro", "blue line", "airport", "wimco nagar", "chennai central", "guindy", "alandur"],
      text: "The Chennai Metro Blue Line runs from Wimco Nagar in the north to Chennai International Airport in the south, passing through Tondiarpet, Chennai Central, Government Estate, Thousand Lights, AG-DMS, Teynampet, Nandanam, Saidapet, Little Mount, Guindy, Alandur, Nanganallur Road and Meenambakkam. It is the fastest way to reach the airport from the city centre and connects north Chennai, Anna Salai and the southern suburbs. Trains typically run every few minutes in peak hours, and Alandur is the interchange with the Green Line." },
    { id: "metro-green", title: "Chennai Metro Green Line — Chennai Central to St Thomas Mount", category: "transit", area: "Chennai",
      tags: ["metro", "green line", "anna nagar", "egmore", "alandur", "st thomas mount", "koyambedu"],
      text: "The Chennai Metro Green Line runs from Chennai Central to St Thomas Mount, passing through Egmore, Nehru Park, Kilpauk, Pachaiyappa's College, Shenoy Nagar, Anna Nagar East, Anna Nagar Tower, Thirumangalam, Koyambedu, CMBT, Arumbakkam, Vadapalani, Ashok Nagar, Ekkattuthangal and Alandur. It serves Anna Nagar, the Koyambedu bus terminus (CMBT) and western neighbourhoods, and interchanges with the Blue Line at Alandur and Chennai Central. St Thomas Mount connects to suburban trains towards Tambaram." },
    { id: "metro-phase2", title: "Chennai Metro Phase 2 expansion", category: "transit", area: "Chennai",
      tags: ["phase 2", "madhavaram", "sholinganallur", "omr metro", "construction", "future"],
      text: "Chennai Metro Phase 2 is a large expansion under construction, with corridors from Madhavaram to SIPCOT along the OMR IT corridor, from Lighthouse to Poonamallee, and from Madhavaram to Sholinganallur. When complete, it will bring metro connectivity to Porur, the OMR corridor, Poonamallee and north Chennai localities that currently depend on buses. Construction zones along these corridors cause temporary traffic diversions and slower road speeds." },
    { id: "mtc-bus", title: "MTC buses and major bus hubs", category: "transit", area: "Chennai",
      tags: ["mtc", "bus", "koyambedu", "cmbt", "broadway", "t nagar bus terminus", "tambaram"],
      text: "The Metropolitan Transport Corporation (MTC) runs Chennai's city bus network, one of India's largest, with hubs at Koyambedu CMBT (intercity and city), Broadway, T Nagar, Tambaram, Thiruvanmiyur, Vadapalani and Guindy. Ordinary, express and deluxe services cover most neighbourhoods, and women residents travel free on ordinary MTC buses under the state scheme. Buses are the most affordable mode but share road congestion, so peak-hour journeys on Anna Salai, OMR and GST Road can be slow." },
    { id: "mrts-suburban", title: "MRTS and suburban rail", category: "transit", area: "Chennai",
      tags: ["mrts", "suburban train", "chennai beach", "velachery", "tambaram", "thiruvanmiyur"],
      text: "Chennai's suburban rail network has three main arms: Chennai Beach to Tambaram–Chengalpattu in the south, Chennai Central to Arakkonam in the west, and Chennai Central to Gummidipoondi in the north. The MRTS (Mass Rapid Transit System) elevated line runs from Chennai Beach through Mylapore, Thiruvanmiyur, Perungudi and Velachery, serving the eastern coastal corridor. Suburban trains are cheap and frequent, and stations like Guindy, Tambaram, Mambalam and Egmore are major interchanges." },
    { id: "airport", title: "Chennai International Airport", category: "transit", area: "Meenambakkam",
      tags: ["airport", "flight", "meenambakkam", "tirusulam", "gst road", "metro airport"],
      text: "Chennai International Airport at Meenambakkam, on GST Road in the south of the city, handles domestic and international flights with terminals for both. The Blue Line metro station at the airport and the Tirusulam suburban station opposite make rail the most predictable way to reach it during peak traffic. GST Road and the Kathipara interchange are the main road approaches and congest heavily in rush hours, so travellers from Anna Nagar or Porur should allow generous buffer time." },

    // ---- Traffic corridors ----
    { id: "traffic-anna-salai", title: "Anna Salai (Mount Road) traffic pattern", category: "traffic", area: "Anna Salai",
      tags: ["anna salai", "mount road", "traffic", "peak hour", "guindy", "saidapet"],
      text: "Anna Salai, historically Mount Road, is Chennai's central arterial from Parry's Corner through Thousand Lights, Teynampet, Saidapet and Guindy to Kathipara. It carries government, commercial and through traffic, and congestion peaks between 8 and 10 in the morning and 5 and 8 in the evening, worst near Saidapet, Nandanam and the Guindy–Kathipara stretch. The Blue Line metro runs parallel to much of Anna Salai and is usually faster than driving in peak hours." },
    { id: "traffic-omr-gst", title: "OMR and GST Road peak-hour congestion", category: "traffic", area: "OMR",
      tags: ["omr traffic", "gst road", "peak hour", "sholinganallur", "tambaram", "congestion"],
      text: "OMR and GST Road are Chennai's two heaviest commuter corridors. OMR traffic surges as IT employees travel to Perungudi and Sholinganallur in the morning and return in the evening, with bottlenecks at Kandanchavadi, Perungudi toll area and Sholinganallur junction. GST Road carries suburban, airport and intercity traffic through Guindy, Pallavaram, Chromepet and Tambaram, and is slow for long peak stretches. Rain, waterlogging or a single breakdown can cascade into corridor-wide delays on both roads." },
    { id: "traffic-poonamallee-kathipara", title: "Poonamallee High Road and Kathipara interchange", category: "traffic", area: "Guindy",
      tags: ["poonamallee high road", "kathipara", "traffic", "koyambedu", "maduravoyal"],
      text: "Poonamallee High Road (NH 48) links Chennai Central and Egmore through Kilpauk, Koyambedu and Maduravoyal towards Poonamallee and Bengaluru. It is a critical westbound corridor with heavy bus, truck and commuter traffic, and metro construction has narrowed stretches in places. The Kathipara cloverleaf near Guindy is the city's most complex interchange, connecting Anna Salai, GST Road, Inner Ring Road and Mount-Poonamallee Road; wrong-lane entries and peak merging make it slow despite its size." },

    // ---- Flood / weather / environment ----
    { id: "flood-zones", title: "Flood-prone zones in Chennai", category: "weather", area: "Chennai",
      tags: ["flood", "waterlogging", "velachery", "mudichur", "kolathur", "adyar river", "2015 floods"],
      text: "Chennai's most flood-prone areas include Velachery, Mudichur and Varadharajapuram near the Adyar river, Kolathur and parts of north Chennai near the Kosasthalaiyar, low-lying streets along the Adyar and Cooum river banks, Perungudi and Thoraipakkam near the Pallikaranai marsh, and pockets of T Nagar, Ashok Nagar and Porur near lakes and canals. The December 2015 floods, when the Adyar river breached and reservoirs released water, remain the reference disaster. During intense north-east monsoon rain, avoid underpasses, river-bank roads and known waterlogging points, and follow Greater Chennai Corporation and IMD alerts." },
    { id: "weather-monsoon", title: "Chennai weather and the north-east monsoon", category: "weather", area: "Chennai",
      tags: ["monsoon", "rain", "october", "november", "december", "cyclone", "summer", "heat"],
      text: "Chennai has a tropical climate: hot summers from March to June with temperatures often crossing 38 degrees, a mild south-west monsoon contribution, and its main rainfall from the north-east monsoon between October and December. November is typically the wettest month, and Bay of Bengal cyclones in October–December can bring extreme rain and wind. December and January are the most pleasant months, with cooler mornings around the Margazhi season. Humidity is high for most of the year because of the coastal location." },
    { id: "aqi-air", title: "Air quality (AQI) in Chennai", category: "weather", area: "Chennai",
      tags: ["aqi", "air quality", "pollution", "pm2.5", "manali", "ennore"],
      text: "Chennai's air quality is generally better than many Indian metros thanks to sea breeze, but AQI worsens in winter mornings, during Deepavali firecracker peaks, and near industrial clusters in Manali and Ennore in the north. Traffic corridors, construction dust and the Perungudi dumpsite affect local readings. Sensitive groups should check AQI before outdoor exercise on still winter mornings, and the sea breeze usually improves air quality by afternoon." },
    { id: "water-bodies", title: "Lakes, rivers and water bodies of Chennai", category: "environment", area: "Chennai",
      tags: ["adyar river", "cooum", "chembarambakkam", "puzhal", "porur lake", "pallikaranai marsh"],
      text: "Chennai is drained by the Adyar and Cooum rivers and the Buckingham Canal, and supplied by reservoirs including Chembarambakkam, Puzhal (Red Hills), Poondi and Cholavaram. Urban lakes such as Porur, Velachery, Ambattur and Sholinganallur lakes, and the Pallikaranai marsh wetland, store rainwater and buffer floods. Encroachment and siltation have shrunk many water bodies, which worsens both water scarcity in summer and flooding in the monsoon. Restoration of lakes and the marsh is a major civic priority." },

    // ---- Landmarks / culture ----
    { id: "landmark-marina", title: "Marina Beach and the lighthouse", category: "landmark", area: "Marina",
      tags: ["marina beach", "lighthouse", "beach", "promenade", "sunrise"],
      text: "Marina Beach, along the Bay of Bengal from the Cooum mouth to the lighthouse, is one of the longest urban beaches in the world and Chennai's most loved public space. Crowds gather at sunrise for walks and in the evening for street food, and the promenade hosts memorials, statues and the historic lighthouse. Swimming is dangerous due to strong currents. The beach and Kamarajar Salai see heavy weekend and festival crowds, and traffic restrictions apply during major events." },
    { id: "landmark-heritage", title: "Kapaleeshwarar Temple, Fort St George and heritage Chennai", category: "landmark", area: "Mylapore",
      tags: ["kapaleeshwarar", "fort st george", "temple", "heritage", "san thome"],
      text: "The Kapaleeshwarar Temple in Mylapore, with its colourful gopuram, is a centrepiece of Dravidian temple architecture and Tamil Shaivite tradition. Fort St George, built by the British East India Company in 1644, houses the Tamil Nadu Legislative Assembly and a museum, marking the founding of colonial Madras. San Thome Basilica, St Mary's Church in the fort and the colonial buildings of Parry's Corner and Egmore complete a heritage trail through the old city." },
    { id: "landmark-institutions", title: "IIT Madras, Anna University and Guindy National Park", category: "landmark", area: "Guindy",
      tags: ["iit madras", "anna university", "guindy national park", "education", "research park"],
      text: "IIT Madras, set in a forested campus near Guindy National Park, is consistently ranked among India's top engineering institutions, and the IIT Madras Research Park on the campus edge hosts deep-tech startups. Anna University, across Sardar Patel Road, is the affiliating university for engineering colleges across Tamil Nadu. Guindy National Park, one of the smallest national parks in India, protects blackbuck and spotted deer inside the city, beside the Snake Park and Children's Park." },
    { id: "events-margazhi-pongal", title: "Margazhi music season and Pongal", category: "events", area: "Mylapore",
      tags: ["margazhi", "music season", "carnatic", "pongal", "festival", "december"],
      text: "The Margazhi music season in December–January is the world's largest Carnatic music festival, with hundreds of concerts across sabhas in Mylapore, Alwarpet, T Nagar and Anna Nagar, drawing rasikas from around the world. Pongal in mid-January, the Tamil harvest festival, brings kolam-decorated streets, sugarcane, jallikattu events in the districts and heavy travel out of the city. Both periods fill hotels, restaurants and concert halls, and evening traffic rises around sabha venues." },
    { id: "events-ipl-chepauk", title: "IPL and cricket at Chepauk (MA Chidambaram Stadium)", category: "events", area: "Chepauk",
      tags: ["ipl", "csk", "chepauk", "cricket", "stadium", "chennai super kings"],
      text: "The MA Chidambaram Stadium at Chepauk is the home of the Chennai Super Kings and one of India's most atmospheric cricket venues, known for its knowledgeable crowds and spin-friendly pitch. IPL match evenings bring road closures and heavy crowds around Wallajah Road, Marina and Triplicane, with special MRTS and metro arrangements for fans. Booking public transport is strongly advised on match days." },
    { id: "food-culture", title: "Chennai food culture — filter coffee to biryani", category: "culture", area: "Chennai",
      tags: ["food", "filter coffee", "idli", "dosa", "biryani", "mess", "tiffin"],
      text: "Chennai's food identity runs from idli, dosa, pongal and filter coffee at heritage tiffin rooms and messes, to Chettinad, Kongunadu and coastal seafood, and the city's beloved biryani spots. Mylapore, Triplicane and T Nagar are famous for traditional vegetarian fare, while Anna Nagar, Nungambakkam and OMR host newer cafes and global restaurants. Evening tiffin and coffee culture shapes traffic and crowd patterns around popular eateries." },
    { id: "safety-tips", title: "Practical safety and civic tips for Chennai", category: "guide", area: "Chennai",
      tags: ["safety", "emergency", "helpline", "rain safety", "heat", "tips"],
      text: "For emergencies in Chennai, dial 112 for police, fire and ambulance, and follow Greater Chennai Corporation and IMD updates during cyclones and floods. In heavy rain, never drive through flooded underpasses or waterlogged streets where manholes may be open. In summer heat, hydrate, avoid midday exertion and watch for heat exhaustion. Use the metro, MRTS and MTC buses to avoid peak traffic, keep digital copies of documents, and prefer authorised auto and cab services with agreed or metered fares." }
  ];

  var zones = [
    { id: "anna-nagar", name: "Anna Nagar", x: 38, y: 24, type: "residential", populationDensity: "high", floodRisk: 0.30, baseCongestion: 0.55, description: "Planned north-west residential hub with metro access." },
    { id: "egmore", name: "Egmore", x: 58, y: 30, type: "transport", populationDensity: "high", floodRisk: 0.35, baseCongestion: 0.60, description: "Central rail hub and museum district." },
    { id: "t-nagar", name: "T Nagar", x: 52, y: 46, type: "commercial", populationDensity: "high", floodRisk: 0.45, baseCongestion: 0.80, description: "Shopping heart — Pondy Bazaar and Ranganathan Street." },
    { id: "mylapore", name: "Mylapore", x: 70, y: 50, type: "heritage", populationDensity: "high", floodRisk: 0.40, baseCongestion: 0.55, description: "Kapaleeshwarar Temple and Margazhi music season." },
    { id: "guindy", name: "Guindy", x: 48, y: 60, type: "industrial", populationDensity: "medium", floodRisk: 0.35, baseCongestion: 0.70, description: "Kathipara interchange, industrial estate, IIT/Anna Univ nearby." },
    { id: "adyar", name: "Adyar", x: 68, y: 64, type: "residential", populationDensity: "medium", floodRisk: 0.55, baseCongestion: 0.55, description: "South bank of Adyar river; institutions and estuary." },
    { id: "besant-nagar", name: "Besant Nagar", x: 80, y: 68, type: "coastal", populationDensity: "medium", floodRisk: 0.50, baseCongestion: 0.40, description: "Elliot's Beach coastal neighbourhood." },
    { id: "porur", name: "Porur", x: 24, y: 52, type: "residential", populationDensity: "high", floodRisk: 0.50, baseCongestion: 0.60, description: "Western suburb around Porur lake." },
    { id: "velachery", name: "Velachery", x: 56, y: 76, type: "residential", populationDensity: "high", floodRisk: 0.85, baseCongestion: 0.65, description: "Dense suburb; among the most flood-prone areas." },
    { id: "perungudi", name: "Perungudi", x: 70, y: 80, type: "it", populationDensity: "medium", floodRisk: 0.75, baseCongestion: 0.70, description: "OMR gateway at Pallikaranai marsh edge." },
    { id: "omr", name: "OMR / Sholinganallur", x: 72, y: 92, type: "it", populationDensity: "medium", floodRisk: 0.65, baseCongestion: 0.75, description: "IT corridor — ELCOT SEZ and software parks." },
    { id: "tambaram", name: "Tambaram", x: 42, y: 94, type: "transport", populationDensity: "high", floodRisk: 0.55, baseCongestion: 0.65, description: "Southern gateway on GST Road and suburban rail." }
  ];

  var corridors = [
    { id: "anna-salai", name: "Anna Salai", from: "Egmore", to: "Guindy", baseLoad: 0.72, peakHours: [8, 9, 18, 19] },
    { id: "omr", name: "OMR (Rajiv Gandhi Salai)", from: "Adyar", to: "OMR / Sholinganallur", baseLoad: 0.78, peakHours: [8, 9, 18, 19] },
    { id: "gst-road", name: "GST Road", from: "Guindy", to: "Tambaram", baseLoad: 0.75, peakHours: [8, 9, 18, 19] },
    { id: "poonamallee-high-road", name: "Poonamallee High Road", from: "Egmore", to: "Porur", baseLoad: 0.68, peakHours: [8, 9, 18, 19] },
    { id: "inner-ring-road", name: "Inner Ring Road", from: "Anna Nagar", to: "Velachery", baseLoad: 0.62, peakHours: [8, 9, 18, 19] },
    { id: "sardar-patel-road", name: "Sardar Patel Road", from: "Guindy", to: "Adyar", baseLoad: 0.58, peakHours: [8, 9, 18, 19] },
    { id: "velachery-main-road", name: "Velachery Main Road", from: "Guindy", to: "Velachery", baseLoad: 0.66, peakHours: [8, 9, 18, 19] },
    { id: "kamarajar-salai", name: "Kamarajar Salai (Marina)", from: "Egmore", to: "Mylapore", baseLoad: 0.45, peakHours: [8, 9, 18, 19] }
  ];

  var metroLines = [
    { id: "blue", name: "Blue Line", color: "#c8f542",
      from: "Wimco Nagar", to: "Chennai Airport",
      stations: ["Wimco Nagar", "Tondiarpet", "Chennai Central", "Government Estate", "Thousand Lights", "AG-DMS", "Teynampet", "Nandanam", "Saidapet", "Little Mount", "Guindy", "Alandur", "Nanganallur Road", "Meenambakkam", "Chennai Airport"] },
    { id: "green", name: "Green Line", color: "#f4f2ec",
      from: "Chennai Central", to: "St Thomas Mount",
      stations: ["Chennai Central", "Egmore", "Nehru Park", "Kilpauk", "Shenoy Nagar", "Anna Nagar East", "Anna Nagar Tower", "Thirumangalam", "Koyambedu", "CMBT", "Vadapalani", "Ashok Nagar", "Ekkattuthangal", "Alandur", "St Thomas Mount"] }
  ];

  var sampleQuestions = [
    "Innaiku T Nagar pogalama? traffic epdi iruku?",
    "How do I get from Anna Nagar to the airport by metro?",
    "Which areas in Chennai are most flood-prone during the north-east monsoon?",
    "வேளச்சேரியில் மழை பெய்தால் வெள்ளம் வருமா?",
    "What is the best way to reach Sholinganallur on OMR during peak hours?",
    "Tell me about the Margazhi music season in Mylapore.",
    "Is Anna Salai congested right now, and what is the faster alternative?",
    "What should I know about Chennai weather in November and December?"
  ];

  var api = {
    meta: { city: "Chennai", updated: "2026-12-25", note: "Curated sample dataset for demonstration; not live government feeds." },
    documents: documents,
    zones: zones,
    corridors: corridors,
    metroLines: metroLines,
    sampleQuestions: sampleQuestions
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PulseGridData = api;
})(typeof window !== "undefined" ? window : globalThis);
