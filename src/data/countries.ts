import { ContinentRegion, Country, Region } from '../types/game';

/**
 * Single Source of Truth mapping world-atlas/countries-50m.json ISO-3166-1 numeric IDs
 * cleanly to ISO alpha-2 flag codes, country names, capitals, regions, and microstate pin coordinates.
 * Antarctica (010) is excluded by design.
 */
export const COUNTRIES: Country[] = [
  // ======================== EUROPE (45) ========================
  { id: '008', iso2: 'al', name: 'Albania', capital: 'Tirana', region: 'Europe' },
  { id: '020', iso2: 'ad', name: 'Andorra', capital: 'Andorra la Vella', region: 'Europe', isMicrostate: true, pinCoords: [1.5218, 42.5063] },
  { id: '040', iso2: 'at', name: 'Austria', capital: 'Vienna', region: 'Europe' },
  { id: '112', iso2: 'by', name: 'Belarus', capital: 'Minsk', region: 'Europe' },
  { id: '056', iso2: 'be', name: 'Belgium', capital: 'Brussels', region: 'Europe' },
  { id: '070', iso2: 'ba', name: 'Bosnia and Herzegovina', capital: 'Sarajevo', region: 'Europe' },
  { id: '100', iso2: 'bg', name: 'Bulgaria', capital: 'Sofia', region: 'Europe' },
  { id: '191', iso2: 'hr', name: 'Croatia', capital: 'Zagreb', region: 'Europe' },
  { id: '196', iso2: 'cy', name: 'Cyprus', capital: 'Nicosia', region: 'Europe', isMicrostate: true, pinCoords: [33.4299, 35.1264] },
  { id: '203', iso2: 'cz', name: 'Czechia', capital: 'Prague', region: 'Europe' },
  { id: '208', iso2: 'dk', name: 'Denmark', capital: 'Copenhagen', region: 'Europe' },
  { id: '233', iso2: 'ee', name: 'Estonia', capital: 'Tallinn', region: 'Europe' },
  { id: '246', iso2: 'fi', name: 'Finland', capital: 'Helsinki', region: 'Europe' },
  { id: '250', iso2: 'fr', name: 'France', capital: 'Paris', region: 'Europe' },
  { id: '276', iso2: 'de', name: 'Germany', capital: 'Berlin', region: 'Europe' },
  { id: '300', iso2: 'gr', name: 'Greece', capital: 'Athens', region: 'Europe' },
  { id: '348', iso2: 'hu', name: 'Hungary', capital: 'Budapest', region: 'Europe' },
  { id: '352', iso2: 'is', name: 'Iceland', capital: 'Reykjavik', region: 'Europe' },
  { id: '372', iso2: 'ie', name: 'Ireland', capital: 'Dublin', region: 'Europe' },
  { id: '380', iso2: 'it', name: 'Italy', capital: 'Rome', region: 'Europe' },
  { id: 'XKX', iso2: 'xk', name: 'Kosovo', capital: 'Pristina', region: 'Europe', isMicrostate: true, pinCoords: [20.903, 42.6026] },
  { id: '428', iso2: 'lv', name: 'Latvia', capital: 'Riga', region: 'Europe' },
  { id: '438', iso2: 'li', name: 'Liechtenstein', capital: 'Vaduz', region: 'Europe', isMicrostate: true, pinCoords: [9.5554, 47.166] },
  { id: '440', iso2: 'lt', name: 'Lithuania', capital: 'Vilnius', region: 'Europe' },
  { id: '442', iso2: 'lu', name: 'Luxembourg', capital: 'Luxembourg City', region: 'Europe', isMicrostate: true, pinCoords: [6.1296, 49.8153] },
  { id: '470', iso2: 'mt', name: 'Malta', capital: 'Valletta', region: 'Europe', isMicrostate: true, pinCoords: [14.3754, 35.9375] },
  { id: '498', iso2: 'md', name: 'Moldova', capital: 'Chișinău', region: 'Europe' },
  { id: '492', iso2: 'mc', name: 'Monaco', capital: 'Monaco', region: 'Europe', isMicrostate: true, pinCoords: [7.4246, 43.7384] },
  { id: '499', iso2: 'me', name: 'Montenegro', capital: 'Podgorica', region: 'Europe', isMicrostate: true, pinCoords: [19.3744, 42.7087] },
  { id: '528', iso2: 'nl', name: 'Netherlands', capital: 'Amsterdam', region: 'Europe' },
  { id: '807', iso2: 'mk', name: 'North Macedonia', capital: 'Skopje', region: 'Europe' },
  { id: '578', iso2: 'no', name: 'Norway', capital: 'Oslo', region: 'Europe' },
  { id: '616', iso2: 'pl', name: 'Poland', capital: 'Warsaw', region: 'Europe' },
  { id: '620', iso2: 'pt', name: 'Portugal', capital: 'Lisbon', region: 'Europe' },
  { id: '642', iso2: 'ro', name: 'Romania', capital: 'Bucharest', region: 'Europe' },
  { id: '643', iso2: 'ru', name: 'Russia', capital: 'Moscow', region: 'Europe' },
  { id: '674', iso2: 'sm', name: 'San Marino', capital: 'San Marino', region: 'Europe', isMicrostate: true, pinCoords: [12.4578, 43.9424] },
  { id: '688', iso2: 'rs', name: 'Serbia', capital: 'Belgrade', region: 'Europe' },
  { id: '703', iso2: 'sk', name: 'Slovakia', capital: 'Bratislava', region: 'Europe' },
  { id: '705', iso2: 'si', name: 'Slovenia', capital: 'Ljubljana', region: 'Europe' },
  { id: '724', iso2: 'es', name: 'Spain', capital: 'Madrid', region: 'Europe' },
  { id: '752', iso2: 'se', name: 'Sweden', capital: 'Stockholm', region: 'Europe' },
  { id: '756', iso2: 'ch', name: 'Switzerland', capital: 'Bern', region: 'Europe' },
  { id: '804', iso2: 'ua', name: 'Ukraine', capital: 'Kyiv', region: 'Europe' },
  { id: '826', iso2: 'gb', name: 'United Kingdom', capital: 'London', region: 'Europe' },
  { id: '336', iso2: 'va', name: 'Vatican City', capital: 'Vatican City', region: 'Europe', isMicrostate: true, pinCoords: [12.4534, 41.9029] },

  // ======================== ASIA (48) ========================
  { id: '004', iso2: 'af', name: 'Afghanistan', capital: 'Kabul', region: 'Asia' },
  { id: '051', iso2: 'am', name: 'Armenia', capital: 'Yerevan', region: 'Asia' },
  { id: '031', iso2: 'az', name: 'Azerbaijan', capital: 'Baku', region: 'Asia' },
  { id: '048', iso2: 'bh', name: 'Bahrain', capital: 'Manama', region: 'Asia', isMicrostate: true, pinCoords: [50.5577, 26.0667] },
  { id: '050', iso2: 'bd', name: 'Bangladesh', capital: 'Dhaka', region: 'Asia' },
  { id: '064', iso2: 'bt', name: 'Bhutan', capital: 'Thimphu', region: 'Asia' },
  { id: '096', iso2: 'bn', name: 'Brunei', capital: 'Bandar Seri Begawan', region: 'Asia', isMicrostate: true, pinCoords: [114.7277, 4.5353] },
  { id: '116', iso2: 'kh', name: 'Cambodia', capital: 'Phnom Penh', region: 'Asia' },
  { id: '156', iso2: 'cn', name: 'China', capital: 'Beijing', region: 'Asia' },
  { id: '268', iso2: 'ge', name: 'Georgia', capital: 'Tbilisi', region: 'Asia' },
  { id: '356', iso2: 'in', name: 'India', capital: 'New Delhi', region: 'Asia' },
  { id: '360', iso2: 'id', name: 'Indonesia', capital: 'Jakarta', region: 'Asia' },
  { id: '364', iso2: 'ir', name: 'Iran', capital: 'Tehran', region: 'Asia' },
  { id: '368', iso2: 'iq', name: 'Iraq', capital: 'Baghdad', region: 'Asia' },
  { id: '376', iso2: 'il', name: 'Israel', capital: 'Jerusalem', region: 'Asia', isMicrostate: true, pinCoords: [34.8516, 31.0461] },
  { id: '392', iso2: 'jp', name: 'Japan', capital: 'Tokyo', region: 'Asia' },
  { id: '400', iso2: 'jo', name: 'Jordan', capital: 'Amman', region: 'Asia' },
  { id: '398', iso2: 'kz', name: 'Kazakhstan', capital: 'Astana', region: 'Asia' },
  { id: '414', iso2: 'kw', name: 'Kuwait', capital: 'Kuwait City', region: 'Asia', isMicrostate: true, pinCoords: [47.4818, 29.3117] },
  { id: '417', iso2: 'kg', name: 'Kyrgyzstan', capital: 'Bishkek', region: 'Asia' },
  { id: '418', iso2: 'la', name: 'Laos', capital: 'Vientiane', region: 'Asia' },
  { id: '422', iso2: 'lb', name: 'Lebanon', capital: 'Beirut', region: 'Asia', isMicrostate: true, pinCoords: [35.8623, 33.8547] },
  { id: '458', iso2: 'my', name: 'Malaysia', capital: 'Kuala Lumpur', region: 'Asia' },
  { id: '462', iso2: 'mv', name: 'Maldives', capital: 'Malé', region: 'Asia', isMicrostate: true, pinCoords: [73.2207, 3.2028] },
  { id: '496', iso2: 'mn', name: 'Mongolia', capital: 'Ulaanbaatar', region: 'Asia' },
  { id: '104', iso2: 'mm', name: 'Myanmar', capital: 'Naypyidaw', region: 'Asia' },
  { id: '524', iso2: 'np', name: 'Nepal', capital: 'Kathmandu', region: 'Asia' },
  { id: '408', iso2: 'kp', name: 'North Korea', capital: 'Pyongyang', region: 'Asia' },
  { id: '512', iso2: 'om', name: 'Oman', capital: 'Muscat', region: 'Asia' },
  { id: '586', iso2: 'pk', name: 'Pakistan', capital: 'Islamabad', region: 'Asia' },
  { id: '275', iso2: 'ps', name: 'Palestine', capital: 'Ramallah', region: 'Asia', isMicrostate: true, pinCoords: [35.2332, 31.9522] },
  { id: '608', iso2: 'ph', name: 'Philippines', capital: 'Manila', region: 'Asia' },
  { id: '634', iso2: 'qa', name: 'Qatar', capital: 'Doha', region: 'Asia', isMicrostate: true, pinCoords: [51.1839, 25.3548] },
  { id: '682', iso2: 'sa', name: 'Saudi Arabia', capital: 'Riyadh', region: 'Asia' },
  { id: '702', iso2: 'sg', name: 'Singapore', capital: 'Singapore', region: 'Asia', isMicrostate: true, pinCoords: [103.8198, 1.3521] },
  { id: '410', iso2: 'kr', name: 'South Korea', capital: 'Seoul', region: 'Asia' },
  { id: '144', iso2: 'lk', name: 'Sri Lanka', capital: 'Sri Jayawardenepura Kotte', region: 'Asia' },
  { id: '760', iso2: 'sy', name: 'Syria', capital: 'Damascus', region: 'Asia' },
  { id: '158', iso2: 'tw', name: 'Taiwan', capital: 'Taipei', region: 'Asia' },
  { id: '762', iso2: 'tj', name: 'Tajikistan', capital: 'Dushanbe', region: 'Asia' },
  { id: '764', iso2: 'th', name: 'Thailand', capital: 'Bangkok', region: 'Asia' },
  { id: '626', iso2: 'tl', name: 'Timor-Leste', capital: 'Dili', region: 'Asia', isMicrostate: true, pinCoords: [125.7275, -8.8742] },
  { id: '792', iso2: 'tr', name: 'Turkey', capital: 'Ankara', region: 'Asia' },
  { id: '795', iso2: 'tm', name: 'Turkmenistan', capital: 'Ashgabat', region: 'Asia' },
  { id: '784', iso2: 'ae', name: 'United Arab Emirates', capital: 'Abu Dhabi', region: 'Asia' },
  { id: '860', iso2: 'uz', name: 'Uzbekistan', capital: 'Tashkent', region: 'Asia' },
  { id: '704', iso2: 'vn', name: 'Vietnam', capital: 'Hanoi', region: 'Asia' },
  { id: '887', iso2: 'ye', name: 'Yemen', capital: 'Sanaa', region: 'Asia' },

  // ======================== AFRICA (54) ========================
  { id: '012', iso2: 'dz', name: 'Algeria', capital: 'Algiers', region: 'Africa' },
  { id: '024', iso2: 'ao', name: 'Angola', capital: 'Luanda', region: 'Africa' },
  { id: '204', iso2: 'bj', name: 'Benin', capital: 'Porto-Novo', region: 'Africa' },
  { id: '072', iso2: 'bw', name: 'Botswana', capital: 'Gaborone', region: 'Africa' },
  { id: '854', iso2: 'bf', name: 'Burkina Faso', capital: 'Ouagadougou', region: 'Africa' },
  { id: '108', iso2: 'bi', name: 'Burundi', capital: 'Gitega', region: 'Africa', isMicrostate: true, pinCoords: [29.9189, -3.3731] },
  { id: '132', iso2: 'cv', name: 'Cabo Verde', capital: 'Praia', region: 'Africa', isMicrostate: true, pinCoords: [-23.6052, 15.1201] },
  { id: '120', iso2: 'cm', name: 'Cameroon', capital: 'Yaoundé', region: 'Africa' },
  { id: '140', iso2: 'cf', name: 'Central African Republic', capital: 'Bangui', region: 'Africa' },
  { id: '148', iso2: 'td', name: 'Chad', capital: "N'Djamena", region: 'Africa' },
  { id: '174', iso2: 'km', name: 'Comoros', capital: 'Moroni', region: 'Africa', isMicrostate: true, pinCoords: [43.3333, -11.6455] },
  { id: '178', iso2: 'cg', name: 'Republic of the Congo', capital: 'Brazzaville', region: 'Africa' },
  { id: '180', iso2: 'cd', name: 'DR Congo', capital: 'Kinshasa', region: 'Africa' },
  { id: '384', iso2: 'ci', name: "Côte d'Ivoire", capital: 'Yamoussoukro', region: 'Africa' },
  { id: '262', iso2: 'dj', name: 'Djibouti', capital: 'Djibouti', region: 'Africa', isMicrostate: true, pinCoords: [42.5903, 11.8251] },
  { id: '818', iso2: 'eg', name: 'Egypt', capital: 'Cairo', region: 'Africa' },
  { id: '226', iso2: 'gq', name: 'Equatorial Guinea', capital: 'Malabo', region: 'Africa', isMicrostate: true, pinCoords: [10.2679, 1.6508] },
  { id: '232', iso2: 'er', name: 'Eritrea', capital: 'Asmara', region: 'Africa' },
  { id: '748', iso2: 'sz', name: 'Eswatini', capital: 'Mbabane', region: 'Africa', isMicrostate: true, pinCoords: [31.4659, -26.5225] },
  { id: '231', iso2: 'et', name: 'Ethiopia', capital: 'Addis Ababa', region: 'Africa' },
  { id: '266', iso2: 'ga', name: 'Gabon', capital: 'Libreville', region: 'Africa' },
  { id: '270', iso2: 'gm', name: 'Gambia', capital: 'Banjul', region: 'Africa', isMicrostate: true, pinCoords: [-15.3101, 13.4432] },
  { id: '288', iso2: 'gh', name: 'Ghana', capital: 'Accra', region: 'Africa' },
  { id: '324', iso2: 'gn', name: 'Guinea', capital: 'Conakry', region: 'Africa' },
  { id: '624', iso2: 'gw', name: 'Guinea-Bissau', capital: 'Bissau', region: 'Africa', isMicrostate: true, pinCoords: [-15.1804, 11.8037] },
  { id: '404', iso2: 'ke', name: 'Kenya', capital: 'Nairobi', region: 'Africa' },
  { id: '426', iso2: 'ls', name: 'Lesotho', capital: 'Maseru', region: 'Africa', isMicrostate: true, pinCoords: [28.2336, -29.61] },
  { id: '430', iso2: 'lr', name: 'Liberia', capital: 'Monrovia', region: 'Africa' },
  { id: '434', iso2: 'ly', name: 'Libya', capital: 'Tripoli', region: 'Africa' },
  { id: '450', iso2: 'mg', name: 'Madagascar', capital: 'Antananarivo', region: 'Africa' },
  { id: '454', iso2: 'mw', name: 'Malawi', capital: 'Lilongwe', region: 'Africa' },
  { id: '466', iso2: 'ml', name: 'Mali', capital: 'Bamako', region: 'Africa' },
  { id: '478', iso2: 'mr', name: 'Mauritania', capital: 'Nouakchott', region: 'Africa' },
  { id: '480', iso2: 'mu', name: 'Mauritius', capital: 'Port Louis', region: 'Africa', isMicrostate: true, pinCoords: [57.5522, -20.3484] },
  { id: '504', iso2: 'ma', name: 'Morocco', capital: 'Rabat', region: 'Africa' },
  { id: '508', iso2: 'mz', name: 'Mozambique', capital: 'Maputo', region: 'Africa' },
  { id: '516', iso2: 'na', name: 'Namibia', capital: 'Windhoek', region: 'Africa' },
  { id: '562', iso2: 'ne', name: 'Niger', capital: 'Niamey', region: 'Africa' },
  { id: '566', iso2: 'ng', name: 'Nigeria', capital: 'Abuja', region: 'Africa' },
  { id: '646', iso2: 'rw', name: 'Rwanda', capital: 'Kigali', region: 'Africa', isMicrostate: true, pinCoords: [29.8739, -1.9403] },
  { id: '678', iso2: 'st', name: 'São Tomé and Príncipe', capital: 'São Tomé', region: 'Africa', isMicrostate: true, pinCoords: [6.6131, 0.1864] },
  { id: '686', iso2: 'sn', name: 'Senegal', capital: 'Dakar', region: 'Africa' },
  { id: '690', iso2: 'sc', name: 'Seychelles', capital: 'Victoria', region: 'Africa', isMicrostate: true, pinCoords: [55.492, -4.6796] },
  { id: '694', iso2: 'sl', name: 'Sierra Leone', capital: 'Freetown', region: 'Africa' },
  { id: '706', iso2: 'so', name: 'Somalia', capital: 'Mogadishu', region: 'Africa' },
  { id: '710', iso2: 'za', name: 'South Africa', capital: 'Pretoria', region: 'Africa' },
  { id: '728', iso2: 'ss', name: 'South Sudan', capital: 'Juba', region: 'Africa' },
  { id: '729', iso2: 'sd', name: 'Sudan', capital: 'Khartoum', region: 'Africa' },
  { id: '834', iso2: 'tz', name: 'Tanzania', capital: 'Dodoma', region: 'Africa' },
  { id: '768', iso2: 'tg', name: 'Togo', capital: 'Lomé', region: 'Africa' },
  { id: '788', iso2: 'tn', name: 'Tunisia', capital: 'Tunis', region: 'Africa' },
  { id: '800', iso2: 'ug', name: 'Uganda', capital: 'Kampala', region: 'Africa' },
  { id: '894', iso2: 'zm', name: 'Zambia', capital: 'Lusaka', region: 'Africa' },
  { id: '716', iso2: 'zw', name: 'Zimbabwe', capital: 'Harare', region: 'Africa' },

  // ======================== NORTH AMERICA (23) ========================
  { id: '028', iso2: 'ag', name: 'Antigua and Barbuda', capital: "St. John's", region: 'North America', isMicrostate: true, pinCoords: [-61.7964, 17.0608] },
  { id: '044', iso2: 'bs', name: 'Bahamas', capital: 'Nassau', region: 'North America', isMicrostate: true, pinCoords: [-77.3963, 25.0343] },
  { id: '052', iso2: 'bb', name: 'Barbados', capital: 'Bridgetown', region: 'North America', isMicrostate: true, pinCoords: [-59.5432, 13.1939] },
  { id: '084', iso2: 'bz', name: 'Belize', capital: 'Belmopan', region: 'North America' },
  { id: '124', iso2: 'ca', name: 'Canada', capital: 'Ottawa', region: 'North America' },
  { id: '188', iso2: 'cr', name: 'Costa Rica', capital: 'San José', region: 'North America' },
  { id: '192', iso2: 'cu', name: 'Cuba', capital: 'Havana', region: 'North America' },
  { id: '212', iso2: 'dm', name: 'Dominica', capital: 'Roseau', region: 'North America', isMicrostate: true, pinCoords: [-61.371, 15.415] },
  { id: '214', iso2: 'do', name: 'Dominican Republic', capital: 'Santo Domingo', region: 'North America' },
  { id: '222', iso2: 'sv', name: 'El Salvador', capital: 'San Salvador', region: 'North America', isMicrostate: true, pinCoords: [-88.8965, 13.7942] },
  { id: '308', iso2: 'gd', name: 'Grenada', capital: "St. George's", region: 'North America', isMicrostate: true, pinCoords: [-61.679, 12.1165] },
  { id: '320', iso2: 'gt', name: 'Guatemala', capital: 'Guatemala City', region: 'North America' },
  { id: '332', iso2: 'ht', name: 'Haiti', capital: 'Port-au-Prince', region: 'North America' },
  { id: '340', iso2: 'hn', name: 'Honduras', capital: 'Tegucigalpa', region: 'North America' },
  { id: '388', iso2: 'jm', name: 'Jamaica', capital: 'Kingston', region: 'North America', isMicrostate: true, pinCoords: [-77.2975, 18.1096] },
  { id: '484', iso2: 'mx', name: 'Mexico', capital: 'Mexico City', region: 'North America' },
  { id: '558', iso2: 'ni', name: 'Nicaragua', capital: 'Managua', region: 'North America' },
  { id: '591', iso2: 'pa', name: 'Panama', capital: 'Panama City', region: 'North America' },
  { id: '659', iso2: 'kn', name: 'Saint Kitts and Nevis', capital: 'Basseterre', region: 'North America', isMicrostate: true, pinCoords: [-62.783, 17.3578] },
  { id: '662', iso2: 'lc', name: 'Saint Lucia', capital: 'Castries', region: 'North America', isMicrostate: true, pinCoords: [-60.9789, 13.9094] },
  { id: '670', iso2: 'vc', name: 'Saint Vincent and the Grenadines', capital: 'Kingstown', region: 'North America', isMicrostate: true, pinCoords: [-61.2872, 13.2528] },
  { id: '780', iso2: 'tt', name: 'Trinidad and Tobago', capital: 'Port of Spain', region: 'North America', isMicrostate: true, pinCoords: [-61.2225, 10.6918] },
  { id: '840', iso2: 'us', name: 'United States', capital: 'Washington, D.C.', region: 'North America' },

  // ======================== SOUTH AMERICA (12) ========================
  { id: '032', iso2: 'ar', name: 'Argentina', capital: 'Buenos Aires', region: 'South America' },
  { id: '068', iso2: 'bo', name: 'Bolivia', capital: 'Sucre', region: 'South America' },
  { id: '076', iso2: 'br', name: 'Brazil', capital: 'Brasília', region: 'South America' },
  { id: '152', iso2: 'cl', name: 'Chile', capital: 'Santiago', region: 'South America' },
  { id: '170', iso2: 'co', name: 'Colombia', capital: 'Bogotá', region: 'South America' },
  { id: '218', iso2: 'ec', name: 'Ecuador', capital: 'Quito', region: 'South America' },
  { id: '328', iso2: 'gy', name: 'Guyana', capital: 'Georgetown', region: 'South America' },
  { id: '600', iso2: 'py', name: 'Paraguay', capital: 'Asunción', region: 'South America' },
  { id: '604', iso2: 'pe', name: 'Peru', capital: 'Lima', region: 'South America' },
  { id: '740', iso2: 'sr', name: 'Suriname', capital: 'Paramaribo', region: 'South America' },
  { id: '858', iso2: 'uy', name: 'Uruguay', capital: 'Montevideo', region: 'South America' },
  { id: '862', iso2: 've', name: 'Venezuela', capital: 'Caracas', region: 'South America' },

  // ======================== OCEANIA (14) ========================
  { id: '036', iso2: 'au', name: 'Australia', capital: 'Canberra', region: 'Oceania' },
  { id: '242', iso2: 'fj', name: 'Fiji', capital: 'Suva', region: 'Oceania', isMicrostate: true, pinCoords: [178.065, -17.7134] },
  { id: '296', iso2: 'ki', name: 'Kiribati', capital: 'Tarawa', region: 'Oceania', isMicrostate: true, pinCoords: [173.031, 1.4518] },
  { id: '584', iso2: 'mh', name: 'Marshall Islands', capital: 'Majuro', region: 'Oceania', isMicrostate: true, pinCoords: [171.1845, 7.1315] },
  { id: '583', iso2: 'fm', name: 'Micronesia', capital: 'Palikir', region: 'Oceania', isMicrostate: true, pinCoords: [158.161, 6.9248] },
  { id: '520', iso2: 'nr', name: 'Nauru', capital: 'Yaren', region: 'Oceania', isMicrostate: true, pinCoords: [166.9315, -0.5228] },
  { id: '554', iso2: 'nz', name: 'New Zealand', capital: 'Wellington', region: 'Oceania' },
  { id: '585', iso2: 'pw', name: 'Palau', capital: 'Ngerulmud', region: 'Oceania', isMicrostate: true, pinCoords: [134.5825, 7.515] },
  { id: '598', iso2: 'pg', name: 'Papua New Guinea', capital: 'Port Moresby', region: 'Oceania' },
  { id: '882', iso2: 'ws', name: 'Samoa', capital: 'Apia', region: 'Oceania', isMicrostate: true, pinCoords: [-172.1046, -13.759] },
  { id: '090', iso2: 'sb', name: 'Solomon Islands', capital: 'Honiara', region: 'Oceania', isMicrostate: true, pinCoords: [160.1562, -9.6457] },
  { id: '776', iso2: 'to', name: 'Tonga', capital: "Nuku'alofa", region: 'Oceania', isMicrostate: true, pinCoords: [-175.1982, -21.179] },
  { id: '798', iso2: 'tv', name: 'Tuvalu', capital: 'Funafuti', region: 'Oceania', isMicrostate: true, pinCoords: [179.194, -8.5167] },
  { id: '548', iso2: 'vu', name: 'Vanuatu', capital: 'Port Vila', region: 'Oceania', isMicrostate: true, pinCoords: [166.9592, -15.3767] },
];

export const COUNTRY_BY_ID: Record<string, Country> = Object.fromEntries(
  COUNTRIES.map((c) => [c.id, c])
);

export function getCountriesByRegion(region: Region): Country[] {
  if (region === 'World') return COUNTRIES;
  return COUNTRIES.filter((c) => c.region === region);
}

export function getRegionCounts(): Record<Region, number> {
  const counts: Record<Region, number> = {
    World: COUNTRIES.length,
    Europe: 0,
    Asia: 0,
    Africa: 0,
    'North America': 0,
    'South America': 0,
    Oceania: 0,
  };
  for (const c of COUNTRIES) {
    counts[c.region as ContinentRegion] += 1;
  }
  return counts;
}

/**
 * Resolves a world-atlas feature to our unified Country ID, ensuring Kosovo
 * (which has no numeric ID in world-atlas) and padded numeric IDs map cleanly.
 */
export function resolveAtlasFeatureId(rawId: string | number | undefined, rawName?: string): string | null {
  if (rawName === 'Kosovo') return 'XKX';
  if (rawId === undefined || rawId === null) return null;
  const padded = String(rawId).padStart(3, '0');
  if (padded === '010') return null; // Exclude Antarctica
  return COUNTRY_BY_ID[padded] ? padded : null;
}
