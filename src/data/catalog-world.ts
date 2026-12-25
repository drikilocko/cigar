import type { CatalogCigar, Flavor, Strength, Vitola, WrapperShade } from '@/types';

import { GEN_ROWS } from './catalog-gen';

/**
 * Dictionnaire étendu des cigares populaires (fiches indicatives, compactes).
 * Une ligne = marque, ligne, format, longueur (in), cepo, pays, cape, teinte, force, arômes, prix € (séparés par « | »).
 * Teinte : C Claro · N Natural · CC Colorado Claro · CO Colorado · CM Colorado Maduro · M Maduro · O Oscuro
 * Force : L Légère · LM Légère-Moyenne · M Moyenne · MC Moyenne-Corsée · F Corsée
 * Arômes : ce cèdre · cu cuir · ca café · cc cacao · po poivre · ep épices · te terre · no noisette
 *          cr crème · mi miel · ag agrumes · fs fruits secs · va vanille · km caramel · bo boisé · fl floral
 * Prix : indicatifs, à l'unité, en euros. Les fiches détaillées restent dans catalog.ts.
 */
const ROWS = `
Cohiba|Siglo I|Petit Corona|4|40|CU|Vuelta Abajo|CC|M|cr,mi,ce|12
Cohiba|Siglo III|Corona|6.1|42|CU|Vuelta Abajo|CC|M|cr,ce,fl|20
Cohiba|Siglo IV|Corona|5.6|46|CU|Vuelta Abajo|CO|M|mi,ce,cr|24
Cohiba|Siglo V|Lonsdale|6.7|43|CU|Vuelta Abajo|CO|M|ce,mi,no|28
Cohiba|Lanceros|Lancero|7.5|38|CU|Vuelta Abajo|CO|M|mi,cr,fl|30
Cohiba|Esplendidos|Churchill|7|47|CU|Vuelta Abajo|CO|MC|cu,mi,ce|40
Cohiba|Coronas Especiales|Panatela|6|38|CU|Vuelta Abajo|CC|M|cr,mi,fl|22
Cohiba|Medio Siglo|Robusto|4.3|52|CU|Vuelta Abajo|CO|MC|cu,te,mi|22
Cohiba|Genios|Robusto|5.5|52|CU|Vuelta Abajo|CO|MC|mi,cu,ca|38
Cohiba|Maduro 5 Magicos|Robusto|4.5|52|CU|Vuelta Abajo|M|MC|cc,ca,te|32
Cohiba|Siglo de Oro|Toro|6|52|CU|Vuelta Abajo|CO|MC|mi,cr,cu|60
Cohiba|Talisman|Toro|6.1|54|CU|Vuelta Abajo|CO|MC|mi,cc,cu|55
Cohiba|Behike 50|Robusto|4.5|50|CU|Vuelta Abajo|CO|MC|mi,cc,cr|58
Montecristo|No. 1|Lonsdale|6.5|42|CU|Vuelta Abajo|CO|M|ce,ca,te|16
Montecristo|No. 3|Corona|5.5|42|CU|Vuelta Abajo|CO|M|ce,ca,ep|13
Montecristo|No. 5|Petit Corona|4|40|CU|Vuelta Abajo|CO|M|ce,te|9
Montecristo|Petit Edmundo|Robusto|4.3|52|CU|Vuelta Abajo|CO|M|ce,cr,no|15
Montecristo|Double Edmundo|Toro|6.1|50|CU|Vuelta Abajo|CO|M|ce,cr,ca|21
Montecristo|Open Eagle|Torpedo|6.1|54|CU|Vuelta Abajo|CC|LM|cr,no,mi|18
Montecristo|Open Master|Robusto|4.9|50|CU|Vuelta Abajo|CC|LM|cr,no|14
Montecristo|Leyendas|Gordo|5.6|55|CU|Vuelta Abajo|CO|MC|cc,ca,cu|35
Montecristo|Línea 1935 Maltés|Robusto|6|53|CU|Vuelta Abajo|CO|MC|cu,mi,ce|30
Montecristo|Línea 1935 Dumas|Corona|5.1|49|CU|Vuelta Abajo|CO|MC|ce,mi,ca|25
Montecristo|Wide Edmundo|Gordo|5.6|55|CU|Vuelta Abajo|CO|M|ce,cr|22
Romeo y Julieta|Wide Churchill|Robusto|5.1|55|CU|Vuelta Abajo|CC|M|ce,cr,fl|17
Romeo y Julieta|Short Churchill Tubo|Robusto|4.9|50|CU|Vuelta Abajo|CC|M|ce,cr|16
Romeo y Julieta|Mille Fleurs|Corona|5.1|42|CU|Vuelta Abajo|CC|LM|fl,ce|8
Romeo y Julieta|Cedros de Luxe No. 2|Corona|5.6|42|CU|Vuelta Abajo|CC|M|ce,fl|14
Romeo y Julieta|Petit Royales|Petit Corona|3.7|47|CU|Vuelta Abajo|CC|M|ce,cr|9
Romeo y Julieta|Exhibición No. 4|Robusto|5|48|CU|Vuelta Abajo|CO|M|ce,fl,mi|14
Partagás|Serie D No. 5|Robusto|4.3|50|CU|Vuelta Abajo|CM|F|te,cu,ep|13
Partagás|Serie D No. 6|Robusto|3.5|50|CU|Vuelta Abajo|CM|F|te,ep|10
Partagás|Serie E No. 2|Gordo|5.5|54|CU|Vuelta Abajo|CM|F|te,cu,ca|19
Partagás|Serie P No. 2|Torpedo|6.1|52|CU|Vuelta Abajo|CM|F|te,ep,cu|18
Partagás|Serie No. 1|Lonsdale|5.6|52|CU|Vuelta Abajo|CM|F|te,cu|17
Partagás|Shorts|Petit Corona|4.3|42|CU|Vuelta Abajo|CM|MC|te,ep|8
Partagás|Mille Fleurs|Corona|5.1|42|CU|Vuelta Abajo|CO|MC|te,ce|9
Partagás|Super Partagás|Corona|5.4|40|CU|Vuelta Abajo|CO|M|te,ce|6
Hoyo de Monterrey|Epicure No. 1|Corona|5.6|46|CU|Vuelta Abajo|CC|LM|cr,fl,no|15
Hoyo de Monterrey|Epicure Especial|Robusto|5.5|50|CU|Vuelta Abajo|CC|LM|cr,no,mi|17
Hoyo de Monterrey|Double Coronas|Churchill|7.6|49|CU|Vuelta Abajo|CC|M|cr,ce,fl|30
Hoyo de Monterrey|Petit Robustos|Robusto|4|50|CU|Vuelta Abajo|CC|LM|cr,no|11
Hoyo de Monterrey|Le Hoyo de San Juan|Gordo|5.9|54|CU|Vuelta Abajo|CO|M|cr,ce,mi|22
H. Upmann|Magnum 46|Corona|5.6|46|CU|Vuelta Abajo|CO|M|ce,no,cr|14
H. Upmann|Magnum 54|Gordo|4.7|54|CU|Vuelta Abajo|CO|M|ce,no|17
H. Upmann|Half Corona|Petit Corona|3.5|44|CU|Vuelta Abajo|CO|M|ce,no|7
H. Upmann|Connossieur No. 1|Corona|5.6|48|CU|Vuelta Abajo|CO|M|ce,mi,no|16
H. Upmann|Sir Winston|Churchill|7|47|CU|Vuelta Abajo|CO|M|ce,cr|25
H. Upmann|No. 2|Torpedo|6.1|52|CU|Vuelta Abajo|CO|M|ce,no,ca|17
Bolívar|Royal Coronas|Robusto|4.9|50|CU|Vuelta Abajo|CM|F|te,cu,cc|14
Bolívar|Petit Coronas|Petit Corona|5.1|42|CU|Vuelta Abajo|CM|F|te,cu|10
Bolívar|Coronas Gigantes|Churchill|7|47|CU|Vuelta Abajo|CM|F|te,cu,ca|20
Bolívar|Libertador|Gordo|6.5|54|CU|Vuelta Abajo|CM|F|te,cc,cu|22
Trinidad|Coloniales|Corona|5.2|44|CU|Vuelta Abajo|CC|M|mi,ce|16
Trinidad|Reyes|Petit Corona|4.3|40|CU|Vuelta Abajo|CC|M|mi,fl|13
Trinidad|Vigía|Robusto|4.3|54|CU|Vuelta Abajo|CC|M|mi,ce,cr|20
Trinidad|Media Luna|Robusto|4.5|50|CU|Vuelta Abajo|CC|M|mi,cr|18
Trinidad|Topes|Toro|6.1|56|CU|Vuelta Abajo|CO|M|mi,ce,cu|24
Punch|Petit Punch|Petit Corona|4|40|CU|Vuelta Abajo|CO|M|te,fs|7
Punch|Double Coronas|Churchill|7.6|49|CU|Vuelta Abajo|CO|M|te,ce,fs|24
Punch|Short de Punch|Robusto|4.3|48|CU|Vuelta Abajo|CO|M|te,fs|10
Punch|Punch 48|Robusto|4.5|48|CU|Vuelta Abajo|CO|M|te,ce|12
Ramón Allones|Small Club Coronas|Petit Corona|4.3|42|CU|Vuelta Abajo|CM|MC|fs,te|9
Ramón Allones|Gigantes|Churchill|7.6|49|CU|Vuelta Abajo|CM|MC|fs,cu,te|22
Juan López|Selección No. 2|Robusto|4.9|50|CU|Vuelta Abajo|CO|M|te,ce|13
Juan López|Selección No. 1|Corona|5.6|46|CU|Vuelta Abajo|CO|M|te,ce|12
Por Larrañaga|Petit Coronas|Petit Corona|5.1|42|CU|Vuelta Abajo|CC|M|km,mi,ce|9
Por Larrañaga|Picadores|Corona|5|44|CU|Vuelta Abajo|CC|M|km,mi|10
Quai d'Orsay|No. 50|Robusto|4.3|50|CU|Vuelta Abajo|CC|L|cr,no,fl|12
Quai d'Orsay|No. 54|Gordo|5.3|54|CU|Vuelta Abajo|CC|L|cr,no|15
Quai d'Orsay|Coronas Claro|Corona|5.6|42|CU|Vuelta Abajo|C|L|cr,fl|10
Vegas Robaina|Unicos|Torpedo|6.1|52|CU|Vuelta Abajo|CO|MC|te,ca,cu|18
Vegas Robaina|Famosos|Robusto|5|48|CU|Vuelta Abajo|CO|MC|te,ca|14
Vegueros|Entretiempos|Petit Corona|4.3|52|CU|Vuelta Abajo|CO|M|te,ep|8
Vegueros|Tapados|Robusto|4.7|46|CU|Vuelta Abajo|CO|M|te,ep|8
Cuaba|Divinos|Perfecto|4|43|CU|Vuelta Abajo|CO|M|ep,ce|9
Cuaba|Exclusivos|Perfecto|5.7|46|CU|Vuelta Abajo|CO|M|ep,ce,mi|14
Cuaba|Salomones|Perfecto|7.2|57|CU|Vuelta Abajo|CO|MC|ep,cu,mi|28
San Cristóbal de La Habana|La Fuerza|Robusto|5.5|50|CU|Vuelta Abajo|CO|M|ce,te|13
José L. Piedra|Petit Cetros|Petit Corona|5|38|CU|Vuelta Arriba|CO|M|te,bo|4
José L. Piedra|Conservas|Robusto|5.7|46|CU|Vuelta Arriba|CO|M|te,bo|5
Diplomáticos|No. 2|Torpedo|6.1|52|CU|Vuelta Abajo|CO|MC|ce,ca,te|16
Saint Luis Rey|Regios|Robusto|4.9|48|CU|Vuelta Abajo|CO|M|ce,ep|13
El Rey del Mundo|Choix Suprême|Robusto|5|48|CU|Vuelta Abajo|CC|L|cr,fl|12
Sancho Panza|Non Plus|Corona|5.1|42|CU|Vuelta Abajo|CC|L|cr,ce|9
Fonseca|Cosacos|Corona|5.3|42|CU|Vuelta Abajo|CC|LM|cr,ce|8
La Gloria Cubana|Médaille d'Or No. 4|Panatela|6|32|CU|Vuelta Abajo|CC|LM|ce,fl|9
Arturo Fuente|Opus X Perfecxion No. 2|Torpedo|6.4|52|DO|Rosado (Chateau de la Fuente)|CM|F|ep,cu,ce|38
Arturo Fuente|Opus X Petit Lancero|Lancero|6.3|39|DO|Rosado (Chateau de la Fuente)|CM|F|ep,ce|30
Arturo Fuente|Opus X Double Corona|Churchill|7.6|49|DO|Rosado (Chateau de la Fuente)|CM|F|ep,cu,ce|42
Arturo Fuente|Hemingway Classic|Perfecto|7|48|DO|Cameroun|CO|M|ce,no,ep|14
Arturo Fuente|Hemingway Best Seller|Perfecto|4.5|55|DO|Cameroun|CO|M|ce,no|13
Arturo Fuente|Hemingway Signature|Perfecto|6|47|DO|Cameroun|CO|M|ce,no,cr|12
Arturo Fuente|Don Carlos Robusto|Robusto|5.3|50|DO|Cameroun|CO|M|ce,cr,no|14
Arturo Fuente|Don Carlos No. 2|Torpedo|5.8|55|DO|Cameroun|CO|M|ce,cr,ep|16
Arturo Fuente|Don Carlos Eye of the Shark|Perfecto|5.8|52|DO|Cameroun|CO|MC|ce,ep,cr|28
Arturo Fuente|Gran Reserva Chateau Fuente|Robusto|4.5|50|DO|Connecticut Shade|N|M|ce,cr|8
Arturo Fuente|Gran Reserva Corona Imperial|Churchill|6.5|46|DO|Connecticut Shade|N|M|ce,cr|8
Arturo Fuente|8-5-8 Flor Fina|Corona|6|47|DO|Connecticut Shade|N|M|ce,cr,no|8
Arturo Fuente|Añejo No. 50|Robusto|5.3|50|DO|Connecticut Broadleaf (fût de cognac)|M|MC|cc,fs,ep|22
Arturo Fuente|Añejo Shark|Perfecto|5.8|54|DO|Connecticut Broadleaf (fût de cognac)|M|MC|cc,fs,ca|28
Arturo Fuente|Rare Pink Short Story|Perfecto|4|49|DO|Rosado|CO|MC|ep,ce|26
Padrón|1926 Serie No. 1 Maduro|Churchill|6.75|54|NI|Nicaragua|M|F|cc,ca,ep|30
Padrón|1926 Serie No. 2 Maduro|Belicoso|5.5|52|NI|Nicaragua|M|F|cc,ca,cu|28
Padrón|1926 Serie No. 6 Maduro|Robusto|4.75|50|NI|Nicaragua|M|F|cc,ca|24
Padrón|1926 Serie No. 35 Maduro|Petit Corona|4|48|NI|Nicaragua|M|F|cc,ca|18
Padrón|1926 Serie No. 40|Gordo|6.5|54|NI|Nicaragua|M|F|cc,ca,te|32
Padrón|1964 Anniversary Imperial|Toro|6|54|NI|Nicaragua|M|MC|cc,ca,te|19
Padrón|1964 Anniversary Principe|Robusto|4.5|46|NI|Nicaragua|M|MC|cc,ca|14
Padrón|1964 Anniversary Torpedo|Torpedo|6|52|NI|Nicaragua|M|MC|cc,ca,ep|20
Padrón|1964 Anniversary Diplomatico|Churchill|7|50|NI|Nicaragua|M|MC|cc,ca,te|22
Padrón|1964 Anniversary Monarca|Corona|6.5|46|NI|Nicaragua|M|MC|cc,ca|16
Padrón|Family Reserve 45 Years|Toro|6|54|NI|Nicaragua|M|F|cc,ca,cu|35
Padrón|Family Reserve 50 Years|Robusto|5|54|NI|Nicaragua|M|F|cc,ca,ep|40
Padrón|Damaso No. 15|Toro|6|52|NI|Connecticut Shade|C|LM|cr,no,bo|16
Padrón|2000 Maduro|Robusto|5|50|NI|Nicaragua|M|MC|cc,te|8
Padrón|3000 Maduro|Robusto|5.5|52|NI|Nicaragua|M|MC|cc,te,ca|9
Padrón|Delicias|Corona|4.9|46|NI|Nicaragua|CO|MC|te,ca|7
Oliva|Serie V Belicoso|Belicoso|5|54|NI|Équateur Habano Sun Grown|CM|F|po,ca,cc|10
Oliva|Serie V Torpedo|Torpedo|6.5|52|NI|Équateur Habano Sun Grown|CM|F|po,ca,cu|11
Oliva|Serie V Double Robusto|Robusto|5|54|NI|Équateur Habano Sun Grown|CM|F|po,ca|10
Oliva|Serie V Churchill Extra|Churchill|7|50|NI|Équateur Habano Sun Grown|CM|F|po,ca,cu|11
Oliva|Serie V Melanio Robusto|Robusto|5|50|NI|Équateur Sumatra|CO|MC|cc,ca,ep|13
Oliva|Serie V Melanio Maduro Figurado|Torpedo|6.5|52|NI|Mexique San Andrés Maduro|M|F|cc,ca,te|15
Oliva|Serie G Robusto|Robusto|4.5|50|NI|Cameroun|CO|M|ce,no,ep|6
Oliva|Serie G Maduro Robusto|Robusto|4.5|50|NI|Connecticut Broadleaf|M|M|cc,ca|6
Oliva|Serie O Robusto|Robusto|5|50|NI|Nicaragua Habano|CO|MC|cu,ca,ep|7
Oliva|Connecticut Reserve Robusto|Robusto|5|50|NI|Connecticut Shade|C|LM|cr,no|7
Oliva|Master Blends 3 Robusto|Robusto|5|50|NI|Connecticut Broadleaf|M|F|cc,te,ca|12
My Father|The Judge Grand Robusto|Robusto|5.6|60|NI|Équateur Habano Rosado|CO|F|po,cu,ca|13
My Father|The Judge Toro|Toro|6|56|NI|Équateur Habano Rosado|CO|F|po,cu,ca|13
My Father|No. 1 Robusto|Robusto|5.25|52|NI|Nicaragua Habano Rosado|CO|MC|po,ep,cu|11
My Father|Le Bijou 1922 Petit Robusto|Robusto|4.5|50|NI|Nicaragua Habano Oscuro|O|F|po,cc,ca|12
My Father|Flor de las Antillas Toro|Toro|6|52|NI|Nicaragua Sun Grown|CO|MC|ce,ep,cr|10
My Father|El Centurion Robusto|Robusto|5.5|52|NI|Nicaragua|CO|MC|po,cu,ep|10
Tatuaje|Havana VI Verocu|Toro|5.75|52|NI|Équateur|CO|MC|po,cu,ce|10
Tatuaje|Brown Label Regios|Robusto|5|50|NI|Équateur Habano|CO|MC|po,cu|11
Tatuaje|Black Label Corona Gorda|Corona|5.6|46|NI|Nicaragua|M|F|po,cc,ca|14
Tatuaje|Reserva J21|Robusto|5|52|NI|Nicaragua|CO|F|po,te,cu|12
Drew Estate|Liga Privada No. 9 Robusto|Robusto|5|54|NI|Connecticut Broadleaf Oscuro|O|F|cc,ca,te|16
Drew Estate|Liga Privada No. 9 Belicoso|Belicoso|6|52|NI|Connecticut Broadleaf Oscuro|O|F|cc,ca,te|17
Drew Estate|Liga Privada T52 Toro|Toro|6|52|NI|Connecticut Habano Stalk Cut|M|F|cu,te,ep|17
Drew Estate|Liga Privada Único Flying Pig|Perfecto|3.9|60|NI|Connecticut Broadleaf Oscuro|O|F|cc,ca|18
Drew Estate|Undercrown Maduro Robusto|Robusto|5|54|NI|Mexique San Andrés|M|MC|cc,ca,te|9
Drew Estate|Undercrown Shade Robusto|Robusto|5|54|NI|Connecticut Shade|C|M|cr,no,ce|9
Drew Estate|Herrera Esteli Toro Especial|Toro|6|52|NI|Équateur Habano|CO|M|cr,ce,ep|11
Drew Estate|Kentucky Fire Cured|Robusto|5|52|NI|Connecticut Broadleaf|M|M|bo,te|7
Drew Estate|Acid Kuba Kuba|Perfecto|5|54|NI|Sumatra|CO|M|fl,va,ep|8
Drew Estate|Java Robusto|Robusto|5|50|NI|Connecticut Broadleaf|M|LM|ca,cc,va|6
Drew Estate|Larutan Dirty Rat|Petit Corona|5|44|NI|Connecticut Broadleaf|O|F|cc,te|14
Plasencia|Alma Fuerte Robustus I|Robusto|5|56|NI|Nicaragua Jalapa|CM|MC|cu,cc,ep|16
Plasencia|Alma del Fuego Concepcion|Robusto|5|50|NI|Nicaragua|CO|MC|ep,cu|12
Plasencia|Reserva Original Robusto|Robusto|5|50|NI|Nicaragua|CO|M|ce,te|9
Plasencia|Cosecha 146 Robusto|Robusto|5|50|NI|Nicaragua|CO|MC|cu,ca,ep|12
Rocky Patel|Decade Robusto|Robusto|5|50|HN|Équateur Sumatra|CO|MC|ep,ce,cu|10
Rocky Patel|Edge Corojo Toro|Toro|6|52|HN|Corojo|CO|MC|po,ep|8
Rocky Patel|Sun Grown Maduro Robusto|Robusto|5|50|NI|Mexique San Andrés|M|MC|cc,ca,te|10
Rocky Patel|Hamlet 25th Year Toro|Toro|6|52|HN|Équateur Habano|CO|M|ce,cr,ep|11
Rocky Patel|Fifteenth Anniversary Robusto|Robusto|5|50|NI|Équateur|CO|MC|cu,ep,ce|12
Rocky Patel|The Edge Lite Toro|Toro|6|52|HN|Connecticut|C|LM|cr,no|7
Davidoff|Grand Cru No. 2|Corona|5.6|43|DO|Équateur Connecticut|C|LM|cr,ce,no|14
Davidoff|Aniversario No. 3|Churchill|6|50|DO|Équateur Connecticut|C|LM|cr,ce,mi|22
Davidoff|Nicaragua Toro|Toro|6|50|NI|Nicaragua Habano Rosado|CO|MC|ce,ep,cu|17
Davidoff|Escurio Robusto|Robusto|4.5|52|DO|Brésil|CO|MC|ep,cr,te|16
Davidoff|Yamasá Robusto|Robusto|5|52|DO|Rép. dom. Yamasá|CM|MC|cu,ep,ca|18
Davidoff|Royal Release Robusto|Robusto|4.9|52|DO|Équateur|CO|M|cr,ce,mi|45
Davidoff|Primeros Maduro|Petit Corona|4|32|DO|Mexique San Andrés|M|M|cc,ca|9
Avo|Classic No. 2|Corona|6|50|DO|Équateur Connecticut|C|LM|cr,ce|12
Avo|Syncro Nicaragua Toro|Toro|6|54|DO|Équateur Habano|CO|MC|ep,cr|13
Zino|Platinum Scepter Chubby|Robusto|4.5|50|HN|Équateur Habano|CO|M|cr,ep|14
Ashton|Classic Magnum|Robusto|5|50|DO|Connecticut Shade|C|L|cr,ce,no|11
Ashton|Cabinet Selection No. 7|Corona|6.25|52|DO|Connecticut Shade|C|LM|cr,ce,mi|14
Ashton|Symmetry Robusto|Robusto|5|50|DO|Équateur Sumatra|CO|MC|ce,ep,cr|15
Ashton|ESG 22 Year Salute|Corona|6|52|DO|Équateur Sun Grown|CO|MC|ep,cu,ce|30
Ashton|VSG Sorcerer|Churchill|7|49|DO|Équateur Sun Grown|CM|F|ep,cu,cc|18
La Aroma de Cuba|Mi Amor Reserva Robusto|Robusto|5|52|NI|Mexique San Andrés|M|MC|cc,ca,te|10
La Flor Dominicana|Andalusian Bull|Perfecto|6.4|64|DO|Équateur|CO|F|ep,cu,ca|20
La Flor Dominicana|Air Bender Chisel|Belicoso|6|54|DO|Équateur Habano|CO|MC|ep,cu|11
La Flor Dominicana|Ligero Cabinet Oscuro L-500|Robusto|5|54|DO|Rép. dom. Oscuro|O|F|po,te,cc|12
E.P. Carrillo|Encore Majestic|Toro|6|52|DO|Équateur Habano|CO|MC|ep,cu,ca|14
E.P. Carrillo|Pledge Prequel|Robusto|5|50|DO|Connecticut Broadleaf|M|MC|cc,ca,ep|12
E.P. Carrillo|La Historia E-III|Robusto|5|54|DO|Mexique San Andrés|M|MC|cc,cu,te|13
Perdomo|Reserve 10th Anniversary Champagne Epicure|Toro|6|54|NI|Connecticut|C|M|cr,no,ca|10
Perdomo|Reserve 10th Anniversary Maduro Robusto|Robusto|5|54|NI|Nicaragua Maduro|M|MC|cc,ca,te|10
Perdomo|20th Anniversary Sun Grown Epicure|Toro|6|54|NI|Nicaragua Sun Grown|CO|MC|ep,cu,ca|11
Joya de Nicaragua|Antaño 1970 Robusto|Robusto|4.75|52|NI|Nicaragua|M|F|po,te,cu|9
Joya de Nicaragua|Cuatro Cinco Toro|Toro|6|52|NI|Nicaragua|CO|MC|cu,ep,ca|20
Joya de Nicaragua|Cabinetta Robusto|Robusto|5|52|NI|Équateur Connecticut|C|LM|cr,no|6
Alec Bradley|Prensado Robusto|Robusto|5|50|HN|Honduras Corojo|CM|F|po,cc,te|11
Alec Bradley|Black Market Toro|Toro|6|50|HN|Panama|M|MC|cc,ep,te|9
CAO|Flathead V660 Carb|Gordo|6|60|NI|Connecticut Broadleaf|M|F|cc,ca,te|10
CAO|Brazilia Gol!|Robusto|5|56|NI|Brésil Arapiraca|M|MC|cc,ca|7
CAO|Madurado Robusto|Robusto|5|54|NI|Brésil|M|MC|cc,ca|9
Montecristo|Espada Guard|Robusto|5|50|DO|Équateur Habano|CO|MC|ep,cu,ce|13
Montecristo|White Series Toro|Toro|6|54|DO|Connecticut Shade|C|LM|cr,no,ce|11
Romeo y Julieta|1875 Reserva Especial Robusto|Robusto|5|50|DO|Indonésie|N|M|ce,cr|7
Romeo y Julieta|Reserva Real Robusto|Robusto|5|52|DO|Équateur Connecticut|C|LM|cr,no|8
H. Upmann|The Banker Annuity|Toro|6|52|DO|Équateur Habano|CO|MC|ep,cu|11
H. Upmann|1844 Reserve Robusto|Robusto|5|50|DO|Équateur Habano|CO|M|ce,cr|8
Macanudo|Café Robusto|Robusto|5|49|DO|Connecticut Shade|C|L|cr,no|8
Macanudo|Inspirado Black Robusto|Robusto|5|50|DO|Connecticut Broadleaf|M|M|cc,ca|9
Macanudo|Vintage 1997|Toro|6|49|DO|Connecticut Shade|C|LM|cr,mi|14
Hoyo de Monterrey|Excalibur No. 1|Churchill|7.25|54|HN|Connecticut Shade|N|M|ce,te|10
Punch|Rare Corojo Elite|Robusto|5|50|HN|Équateur Corojo|CO|M|te,ep|8
Cohiba|Red Dot Robusto|Robusto|5|49|DO|Cameroun|CO|M|ce,cr,ep|14
Cohiba|Riviera Robusto|Robusto|5.5|54|DO|Équateur Habano|CO|MC|ep,cu,cr|22
Cohiba|Black Robusto|Robusto|5|50|DO|Connecticut Maduro|M|MC|cc,ca|16
Partagás|1845 Clásico Robusto|Robusto|5|50|DO|Connecticut Broadleaf|M|MC|te,cc|9
Gurkha|Ghost Shadow Robusto|Robusto|5|58|DO|Connecticut Broadleaf Maduro|M|F|cc,ca|9
Gurkha|Cellar Reserve 15 Year Hedonism|Gordo|6|60|DO|Rép. dom. Habano|CO|M|ce,cr,ep|11
Aganorsa Leaf|Signature Selection Corona|Corona|5.5|46|NI|Nicaragua Corojo|CO|MC|ep,cu,cr|11
Aganorsa Leaf|Supreme Leaf Toro|Toro|6|52|NI|Nicaragua Corojo 99|CO|MC|ep,cu|10
AJ Fernandez|New World Robusto|Robusto|5.5|55|NI|Nicaragua Habano|CO|MC|po,cu,cc|8
AJ Fernandez|Enclave Robusto|Robusto|5|52|NI|Équateur Habano|CO|MC|ep,cr,cu|8
AJ Fernandez|San Lotano Oval Maduro|Toro|6|54|NI|Connecticut Broadleaf|M|F|cc,ca,po|9
AJ Fernandez|Dias de Gloria Robusto|Robusto|5|54|NI|Équateur Habano|CO|MC|cu,ep,ca|9
Warped|Flor del Valle|Petit Corona|5|44|NI|Nicaragua|CO|M|cr,ce,ep|11
Crowned Heads|Four Kicks Robusto|Robusto|5|50|DO|Équateur Habano|CO|M|cr,ep,ce|9
Crowned Heads|Jericho Hill Shotgun|Lancero|6.3|44|NI|Connecticut Broadleaf|M|MC|cc,te|11
Dunbarton Tobacco & Trust|Sobremesa Cervantes Fino|Corona|6.25|46|NI|Équateur Habano|CO|MC|cr,ep,ce|13
Dunbarton Tobacco & Trust|Mi Querida Ancho Largo|Toro|6|54|NI|Connecticut Broadleaf|M|F|cc,te,ca|12
Foundation|The Tabernacle Toro|Toro|6|52|NI|Connecticut Broadleaf|M|MC|cc,ca,te|12
Foundation|El Güegüense Robusto|Robusto|5|52|NI|Équateur Corojo|CO|M|cr,ep|12
Illusione|Rothchildes|Robusto|4.5|50|NI|Nicaragua|M|MC|ep,te|6
Illusione|Epernay Le Matin|Corona|5|46|NI|Nicaragua|CO|M|cr,ce,fl|13
Camacho|Corojo Robusto|Robusto|5|50|HN|Honduras Corojo|CO|F|po,ep,cu|9
Camacho|Triple Maduro Robusto|Robusto|5|50|HN|Brésil Maduro|M|F|cc,ca,te|11
Brick House|Robusto|Robusto|5|54|NI|Nicaragua Habano|CO|M|cr,no,ep|6
Kristoff|Ligero Maduro Robusto|Robusto|5.5|54|DO|Brésil Maduro|M|F|cc,te|9
Diesel|Unholy Cocktail|Torpedo|5|56|NI|Connecticut Broadleaf|M|F|cc,ca,te|7
Southern Draw|Kudzu Robusto|Robusto|5|54|NI|Équateur Habano|CO|M|cr,ep|9
Southern Draw|Rose of Sharon Robusto|Robusto|5|52|NI|Équateur Sumatra|N|LM|cr,fl,no|9
Villiger|San'Doro Colorado Robusto|Robusto|5|50|DO|Brésil|CO|M|ce,ep|9
Villiger|La Flor de Ynclan Robusto|Robusto|5|54|DO|Équateur Habano|CO|M|cr,ce|10
Balmoral|Añejo XO Rothschild Masivo|Robusto|5|55|DO|Brésil Arapiraca|M|MC|cc,ep|10
Nub|Habano 460|Robusto|4|60|NI|Nicaragua Habano Sun Grown|CO|M|ep,ce|7
Hemingway|Untold Story|Perfecto|4|49|DO|Cameroun|CO|MC|ep,ce,no|28
Cuban Crafters|Cameroon Robusto|Robusto|5|50|HN|Cameroun|CO|M|ce,ep|6
Montecristo|Classic Robusto|Robusto|5|50|DO|Connecticut Shade|N|M|ce,cr|10
Don Tomás|Clásico Robusto|Robusto|5|50|HN|Honduras|N|M|ce,no|6
Te-Amo|Toro|Toro|6|50|MX|Mexique San Andrés|CM|M|te,ca|5
H. Upmann|Vintage Cameroon Robusto|Robusto|5|50|DO|Cameroun|CO|M|ce,ep|8
Casa Magna|Colorado Robusto|Robusto|5|52|NI|Nicaragua|CO|MC|cu,ep|7
Leaf by Oscar|Maduro Toro|Toro|6|52|HN|Connecticut Maduro|M|MC|cc,ca|9
`;

const COUNTRY: Record<string, string> = {
  CU: 'Cuba', DO: 'République dominicaine', NI: 'Nicaragua', HN: 'Honduras', MX: 'Mexique', US: 'États-Unis',
  BR: 'Brésil', EC: 'Équateur', CM: 'Cameroun', ID: 'Indonésie', CR: 'Costa Rica', PA: 'Panama', PH: 'Philippines',
  DE: 'Allemagne', CH: 'Suisse', NL: 'Pays-Bas',
};
const SHADE: Record<string, WrapperShade> = {
  C: 'Claro', N: 'Natural', CC: 'Colorado Claro', CO: 'Colorado', CM: 'Colorado Maduro', M: 'Maduro', O: 'Oscuro',
};
const STRENGTH: Record<string, Strength> = {
  L: 'Légère', LM: 'Légère-Moyenne', M: 'Moyenne', MC: 'Moyenne-Corsée', F: 'Corsée',
};
const FLAVOR: Record<string, Flavor> = {
  ce: 'Cèdre', cu: 'Cuir', ca: 'Café', cc: 'Cacao', po: 'Poivre', ep: 'Épices', te: 'Terre', no: 'Noisette',
  cr: 'Crème', mi: 'Miel', ag: 'Agrumes', fs: 'Fruits secs', va: 'Vanille', km: 'Caramel', bo: 'Boisé', fl: 'Floral',
};

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function worldCatalog(): CatalogCigar[] {
  const out: CatalogCigar[] = [];
  const seen = new Set<string>();
  for (const raw of `${ROWS}\n${GEN_ROWS}`.split('\n')) {
    const f = raw.trim().split('|');
    if (f.length !== 11) continue;
    const [brand, line, vitola, len, ring, cc, wrapper, shade, strength, flavors, price] = f;
    const country = COUNTRY[cc] ?? cc;
    const str = STRENGTH[strength] ?? 'Moyenne';
    const cuban = cc === 'CU';
    const id = slug(`${brand} ${line}`);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      brand,
      line,
      vitola: vitola as Vitola,
      lengthIn: Number(len),
      ringGauge: Number(ring),
      country,
      wrapper: cuban ? `Cuba (${wrapper})` : wrapper,
      wrapperShade: SHADE[shade] ?? 'Colorado',
      binder: cuban ? 'Cuba' : '—',
      filler: cuban ? 'Cuba' : country,
      strength: str,
      flavors: flavors.split(',').map((k) => FLAVOR[k]).filter(Boolean),
      priceSingle: Number(price),
      currency: 'EUR',
      rating: 4,
      ratingCount: 0,
      description: `${vitola} ${len}″ × ${ring}, ${country}. Force ${str.toLowerCase()}. Fiche indicative.`,
    });
  }
  return out;
}
