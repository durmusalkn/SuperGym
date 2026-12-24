// Hazır hareketlerin kısa anlatımı: "Nasıl yapılır?" paneli gösterir. Anahtar, core/catalog.go'daki
// addır; "vücut" vücut ağırlığıyla yapılanları belirtir (kilo kutusu "ek ağırlık" olur).
const V = 'vücut'
const HOWTO = {
  // Göğüs
  'Bench Press': ['Sıraya uzan, gözlerin barın altında, ayakların yerde. Kürek kemiklerini geriye sıkıştır. Barı göğsünün ortasına kontrollü indir, sonra yukarı it.', 'Dirsekler yana tam açılmasın. Ağırsa yanında biri ya da emniyet kolu olsun.'],
  'Dumbbell Press': ['Sıraya uzan, dambılları göğsünün iki yanında tut. Yukarı doğru it, üstte birbirine yaklaştır, yavaşça indir.', 'Dambılları göğüs hizasından daha aşağı düşürme.'],
  'Chest Press (Makine)': ['Koltuğu tutamaklar göğüs ortana gelecek şekilde ayarla. Sırtın dayalı, kolları öne it, yavaşça geri gel.', 'Omuzların öne yuvarlanmasın; dirsekleri sonda kilitleme.'],
  'Smith Machine Bench Press': ['Sırayı bar göğsünün ortasına inecek şekilde yerleştir. Barı çevirip kancadan çıkar, göğsüne indir ve it.', 'Başlamadan emniyet durdurucularını göğüs hizasının hemen altına ayarla.'],
  'Şınav': ['Eller omuzdan biraz geniş, vücut başından topuğa düz. Göğsün yere yaklaşana kadar in, sonra it.', 'Belin çökmesin. Zorsa dizlerin yerde yap.', V],
  'Incline Bench Press': ['Sırayı 30 derece kadar yatır. Barı üst göğsüne (köprücük kemiğinin altına) indir, yukarı it.', 'Sıra çok dikleşirse iş omuza kayar.'],
  'Incline Dumbbell Press': ['30 derece eğimli sırada dambılları üst göğsünün yanına indir, yukarı ve hafif içe doğru it.', 'Belini sıradan aşırı kaldırma.'],
  'Smith Machine Incline Press': ['30 derece eğimli sırayı bar üst göğsüne inecek şekilde koy. Kontrollü indir, it.', 'Emniyet durdurucularını önceden ayarla.'],
  'Decline Bench Press': ['Başın aşağıda, ayakların sabit. Barı alt göğsüne indir ve yukarı it.', 'Barı alırken ve bırakırken yardım iste.'],
  Dips: ['Paralel barda gövdeni hafif öne eğ. Üst kolun yere paralel olana kadar in, sonra it.', 'Omzun ağrıyorsa daha az in. Zorsa destekli makineyi kullan.', V],
  'Pec Deck': ['Sırtın dayalı, dirsekler hafif bükük. Kolları önde birleştir, bir an sık, yavaşça aç.', 'Kolları omzunun gerisine zorlamadan aç.'],
  'Cable Crossover': ['Makaralar yukarıda, bir ayağın önde. Kolları hafif bükük tutup önünde birleştir, yavaşça aç.', 'Hareketi kolunla değil göğsünle yap; dirsek açısı değişmesin.'],
  'Dumbbell Fly': ['Sıraya uzan, dambılları göğsünün üstünde tut. Dirsekler hafif bükük, kolları yana aç ve sarılır gibi kapat.', 'Hafif kilo seç; altta omzunu zorlama.'],
  'Incline Dumbbell Fly': ['30 derece eğimli sırada kolları hafif bükük yana aç, üst göğsünle kapat.', 'Hafif kilo seç; dirsek açısı sabit kalsın.'],
  'Low-to-High Cable Fly': ['Makaralar aşağıda. Kolları aşağıdan yukarı, göz hizasında birleştir, yavaşça geri dön.', 'Omuzlarını kulağına çekme.'],
  'High-to-Low Cable Fly': ['Makaralar yukarıda. Kolları yukarıdan kalça hizasına doğru birleştir, yavaşça aç.', 'Gövdeni sallama.'],
  'Dumbbell Pullover': ['Sıraya uzan, tek dambılı iki elle göğsünün üstünde tut. Başının arkasına indir, göğsünle geri çek.', 'Belin sıradan ayrılmasın; omzunun rahat ettiği yere kadar in.'],

  // Sırt
  'Lat Pulldown': ['Dizlerini desteğin altına sıkıştır, barı omuzdan geniş tut. Göğsün dik, barı üst göğsüne çek, yavaşça bırak.', 'Geriye yatıp sallanma; barı enseye çekme.'],
  Barfiks: ['Barı avuçların karşıya bakacak şekilde, omuzdan geniş tut. Çenen barı geçene kadar çekil, yavaşça in.', 'Sallanma. Zorsa destekli makine ya da lastik kullan.', V],
  'Chin-up': ['Barı avuçların sana bakacak şekilde omuz genişliğinde tut. Çenen barı geçene kadar çekil, yavaşça in.', 'Altta kolların neredeyse düz olsun.', V],
  'Close-Grip Lat Pulldown': ['Dar tutamağı al, göğsün dik. Tutamağı üst göğsüne çek, dirseklerin gövdene yakın olsun.', 'Omuzlarını yukarı kaldırma.'],
  'Assisted Pull-up (Makine)': ['Dizlerini desteğe koy, barı tut ve çenen barı geçene kadar çekil, yavaşça in.', 'Bu makinede kilo yardım demektir: güçlendikçe kiloyu azalt.', 'yardım'],
  'Straight-Arm Pulldown': ['Makaraya dön, barı omuz hizasında düz kolla tut. Kolları bükmeden uyluğuna indir, yavaşça geri dön.', 'Hareketi triceps ile değil sırtınla başlat.'],
  'Seated Cable Row': ['Dizler hafif bükük, sırtın dik otur. Tutamağı karnına çek, kürek kemiklerini sıkıştır, yavaşça uzat.', 'Belinle ileri geri sallanma.'],
  'Barbell Row': ['Kalçadan öne eğil, sırtın düz, dizler hafif bükük. Barı karnına çek, yavaşça indir.', 'Sırtın yuvarlanıyorsa kilo fazladır.'],
  'Dumbbell Row': ['Bir elin ve dizin sırada, sırtın düz. Dambılı kalçana doğru çek, yavaşça indir.', 'Gövdeni döndürme; iki tarafı da yap.'],
  'T-Bar Row': ['Barı bacaklarının arasına al, kalçadan eğil, sırtın düz. Tutamağı göğsüne çek, yavaşça indir.', 'Belini yuvarlama.'],
  'Machine Row': ['Göğsün desteğe dayalı otur. Tutamakları çek, kürek kemiklerini sıkıştır, yavaşça bırak.', 'Göğsünü destekten ayırma.'],
  'Chest-Supported Row': ['Eğimli sıraya yüzüstü yat, dambılları dirseklerinle kalçana doğru çek, yavaşça indir.', 'Boynunu yukarı kaldırma, sıraya yakın tut.'],
  Deadlift: ['Bar ayak ortasının üstünde. Kalçadan eğil, barı tut, sırtını düzleştir. Yeri iterek kalk, barı bacağına yakın tut.', 'Sırtın yuvarlanmasın; yeni başlıyorsan hafifle formu öğren.'],
  'Rack Pull': ['Barı diz hizasındaki desteğe koy. Sırtın düz, kalçanı öne iterek doğrul, kontrollü bırak.', 'Üstte geriye yaslanma.'],
  'Back Extension': ['Kalçan desteğin hemen üstünde. Sırtın düz öne eğil, gövden bacaklarınla düz olana kadar kalk.', 'Üstte belini geriye kırma.', V],
  'Good Morning': ['Bar üst sırtında, dizler hafif bükük. Kalçanı geriye iterek öne eğil, arka bacağın gerilince kalk.', 'Çok hafif başla; sırtın hep düz kalsın.'],
  'Dumbbell Shrug': ['Dambılları yanlarda tut. Omuzlarını kulağına doğru kaldır, bir an bekle, indir.', 'Omuzlarını çevirme, yalnızca yukarı aşağı.'],
  'Barbell Shrug': ['Barı önünde düz kolla tut. Omuzlarını yukarı kaldır, bir an bekle, indir.', 'Kollarını bükme.'],

  // Bacak
  Squat: ['Bar üst sırtında, ayaklar omuz genişliğinde. Sandalyeye oturur gibi in, uyluğun yere paralel olunca kalk.', 'Dizler ayak ucu yönünde, topuklar yerde. Emniyet kollarını ayarla.'],
  'Leg Press': ['Sırtın ve kalçan koltuğa dayalı, ayaklar omuz genişliğinde. Dizlerini 90 dereceye kadar bük, sonra it.', 'Belin koltuktan kalkmasın; üstte dizini kilitleme.'],
  'Hack Squat': ['Sırtın desteğe dayalı, ayaklar biraz önde. Uyluğun paralel olana kadar in, topuğunla it.', 'Dizlerin içe düşmesin.'],
  'Bulgarian Split Squat': ['Arka ayağını sıraya koy, ön ayağın önde. Ön dizini bükerek dik in, ön topuğunla kalk.', 'Önce ağırlıksız dene; iki bacağı da yap.'],
  'Walking Lunge': ['Büyük bir adım at, arka dizin yere yaklaşana kadar in, öne doğru kalkıp diğer bacakla devam et.', 'Gövden dik kalsın.'],
  'Front Squat': ['Barı omuzlarının önünde, dirsekler yukarıda taşı. Gövden dik in ve kalk.', 'Dirsekler düşerse bar öne kayar.'],
  'Goblet Squat': ['Tek dambılı göğsünün önünde dik tut. Dirseklerin dizlerinin arasına girecek kadar in, kalk.', 'Squat öğrenmek için en kolay başlangıç; topuklar yerde.'],
  'Smith Machine Squat': ['Bar üst sırtında, ayaklar biraz önde. Uyluğun paralel olana kadar in, kalk.', 'Emniyet durdurucularını ayarla.'],
  'Leg Extension': ['Dizin makinenin dönme noktasıyla aynı hizada. Bacağını düzleştir, bir an sık, yavaşça indir.', 'Ağırlığı savurma.'],
  'Romanian Deadlift': ['Barı ayakta uyluğunda tut. Dizler hafif bükük, kalçanı geriye iterek barı bacağına yakın indir. Arka bacağın gerilince kalk.', 'Hareket kalçadan; sırtın hep düz.'],
  'Stiff-Leg Deadlift': ['Dizler neredeyse düz, kalçadan eğilerek barı indir, arka bacağın gerilince kalk.', 'Sırtın yuvarlanmadan inebildiğin kadar in.'],
  'Leg Curl': ['Yüzüstü yat, silindir bileğinin hemen üstünde. Topuğunu kalçana çek, yavaşça indir.', 'Kalçan sıradan kalkmasın.'],
  'Seated Leg Curl': ['Otur, silindir bileğinin arkasında, uyluk desteği sıkı. Topuğunu aşağı ve geriye çek, yavaşça bırak.', 'Dizin dönme noktasıyla hizalı olsun.'],
  'Nordic Curl': ['Dizlerinin üstünde dur, ayaklarını sabitle. Gövden düz, yapabildiğin kadar yavaş öne in, ellerinle itip geri dön.', 'Çok zordur; başta küçük aralıkla yap.', V],
  'Hip Thrust': ['Üst sırtın sıraya dayalı, bar kalçanın üstünde (ped koy). Kalçanı gövden düz olana kadar kaldır, sık, indir.', 'Üstte belini kırma, çeneni göğsüne yakın tut.'],
  'Sumo Deadlift': ['Ayaklar geniş, parmak uçları dışa dönük. Barı bacaklarının arasından tut, göğsün dik, yeri iterek kalk.', 'Dizler ayak ucu yönünde açılsın.'],
  'Kettlebell Swing': ['Kettlebell’i bacaklarının arasından geriye al, kalçanı hızla öne iterek göğüs hizasına savur.', 'Güç koldan değil kalçadan; bu bir squat değildir.'],
  'Glute Bridge': ['Sırtüstü yat, dizler bükük. Topuklarınla iterek kalçanı kaldır, üstte sık, indir.', 'Belini değil kalçanı çalıştır.', V],
  'Cable Kickback': ['Bileğine kayışı tak, makaraya dön, hafif öne eğil. Bacağını geriye it, kalçanı sık, yavaşça dön.', 'Belini kırıp bacağı fazla kaldırma.'],
  'Hip Abduction (Makine)': ['Otur, dizlerin pedlerin iç tarafında. Bacaklarını dışa aç, bir an bekle, yavaşça kapat.', 'Ağırlığı çarptırma.'],
  'Hip Adduction (Makine)': ['Otur, pedler dizlerinin iç tarafında. Bacaklarını birleştir, bir an bekle, yavaşça aç.', 'Başlangıç açıklığını zorlamadan ayarla.'],
  'Calf Raise': ['Parmak uçların basamakta. Topuğunu aşağı indir, sonra olabildiğince yüksel, üstte bir an bekle.', 'Sıçramadan, tam aralıkta.'],
  'Seated Calf Raise': ['Ped dizinin üstünde, parmak uçların basamakta. Topuğunu indir, yüksel, üstte bekle.', 'Yavaş in.'],
  'Leg Press Calf Raise': ['Leg press’te yalnızca parmak uçlarını platforma koy. Dizlerin neredeyse düz, platformu parmak ucunla it.', 'Emniyet kolunu açma; ayağın kayarsa tehlikelidir.'],

  // Omuz
  'Shoulder Press': ['Sırtın dayalı otur, tutamaklar omuz hizasında. Yukarı it, yavaşça kulak hizasına indir.', 'Belini aşırı kırma.'],
  'Overhead Press': ['Ayakta, bar köprücük kemiğinde. Karnını ve kalçanı sık, barı başının üstüne it, yavaşça indir.', 'Geriye yaslanma.'],
  'Dumbbell Shoulder Press': ['Otur, dambıllar kulak hizasında. Yukarı it, üstte birbirine yaklaştır, yavaşça indir.', 'Dirsekler hafif önde olsun.'],
  'Arnold Press': ['Dambıllar önünde, avuçlar sana bakıyor. İterken ellerini dışa çevir, üstte avuçlar karşıya baksın.', 'Hafif kiloyla, yavaş çevir.'],
  'Front Raise': ['Dambılları uyluğunun önünde tut. Kollar neredeyse düz, omuz hizasına kaldır, yavaşça indir.', 'Gövdeni sallama.'],
  'Lateral Raise': ['Dambıllar yanlarda, dirsekler hafif bükük. Kollarını yana omuz hizasına kaldır, yavaşça indir.', 'Hafif kilo seç; omuzlarını kulağına çekme.'],
  'Cable Lateral Raise': ['Makara aşağıda, yan dur, uzak elinle tut. Kolunu yana omuz hizasına kaldır, yavaşça indir.', 'İki tarafı da yap.'],
  'Machine Lateral Raise': ['Kolların pedlerin altında. Dirseklerinle yana omuz hizasına it, yavaşça indir.', 'Pedi elinle değil dirseğinle it.'],
  'Upright Row': ['Barı omuz genişliğinde tut. Dirsekler önde giderek göğüs hizasına çek, yavaşça indir.', 'Dirsekleri omuzdan yukarı çıkarma; omzun ağrırsa bırak.'],
  'Face Pull': ['Makaraya halat tak, yüz hizasına ayarla. Halatı yüzüne çek, uçlarını kulaklarına doğru ayır, yavaşça bırak.', 'Hafif kilo; dirsekler yukarıda kalsın.'],
  'Reverse Pec Deck': ['Makineye yüzün dönük otur. Kolları hafif bükük geriye aç, arka omzunu sık, yavaşça dön.', 'Kürek kemiklerini değil omzunun arkasını çalıştır.'],
  'Rear Delt Fly': ['Kalçadan öne eğil, dambıllar aşağıda. Kolları yana aç, yavaşça indir.', 'Hafif kilo; sırtın düz.'],

  // Kol
  'Biceps Curl': ['Dambıllar yanlarda, avuçlar öne. Dirsekler gövdende sabit, yukarı bük, yavaşça indir.', 'Sallanıyorsan kilo fazladır.'],
  'Barbell Curl': ['Barı omuz genişliğinde tut, dirsekler sabit. Omzuna doğru bük, yavaşça indir.', 'Geriye yaslanma.'],
  'Hammer Curl': ['Dambılları avuçlar birbirine bakacak şekilde tut. Dirsekler sabit, yukarı bük, indir.', 'Bileğin düz kalsın.'],
  'EZ Bar Curl': ['Eğimli barın kıvrımlarından tut. Dirsekler sabit, yukarı bük, yavaşça indir.', 'Düz bar bileğini ağrıtıyorsa iyi bir seçimdir.'],
  'Preacher Curl': ['Kollarının arkası pede dayalı. Ağırlığı yukarı bük, neredeyse düz olana kadar yavaşça indir.', 'Altta dirseğini sertçe açma.'],
  'Incline Dumbbell Curl': ['Eğimli sıraya yaslan, kollar aşağı sarksın. Dirsekler yerinde, yukarı bük, yavaşça indir.', 'Omuzlarını öne çıkarma.'],
  'Cable Curl': ['Makara aşağıda, barı tut. Dirsekler sabit, yukarı bük, yavaşça indir.', 'Makineden bir adım uzak dur.'],
  'Concentration Curl': ['Otur, dirseğini uyluğunun içine daya. Dambılı omzuna doğru bük, yavaşça indir.', 'İki kolu da yap.'],
  'Triceps Pushdown': ['Makara yukarıda, dirsekler gövdende sabit. Barı aşağı it, kolunu düzleştir, yavaşça dön.', 'Dirseklerin öne arkaya gitmesin.'],
  'Rope Pushdown': ['Halatı aşağı it, sonda uçlarını yana ayır, bir an sık, yavaşça dön.', 'Gövdenle bastırma.'],
  'Overhead Triceps Extension': ['Ağırlığı başının üstünde tut. Yalnızca dirseği bükerek başının arkasına indir, geri uzat.', 'Dirsekler dışa açılmasın.'],
  'Skull Crusher': ['Sıraya uzan, bar göğsünün üstünde. Dirsekleri bükerek alnına doğru indir, geri uzat.', 'Hafif başla; üst kolun sabit kalsın.'],
  'Close-Grip Bench Press': ['Barı omuz genişliğinde tut. Dirsekler gövdene yakın, alt göğsüne indir, it.', 'Elleri omuzdan dar tutmak bileği zorlar.'],
  'Bench Dips': ['Ellerin arkandaki sırada, bacaklar önde. Dirseklerin 90 derece olana kadar in, it.', 'Omzun ağrırsa bırak; dizini bükmek kolaylaştırır.', V],
  'Triceps Kickback': ['Öne eğil, üst kolun gövdene paralel. Kolunu geriye düzleştir, sık, yavaşça bük.', 'Hafif kilo; yalnızca ön kol hareket etsin.'],
  'Wrist Curl': ['Ön kolun sırada, avuç yukarı, bileğin boşta. Bileğini yukarı bük, yavaşça indir.', 'Hafif kilo, küçük hareket.'],
  'Reverse Curl': ['Barı avuçlar aşağı bakacak şekilde tut. Dirsekler sabit, yukarı bük, yavaşça indir.', 'Normal curl’den hafif seç.'],

  // Karın
  Crunch: ['Sırtüstü yat, dizler bükük. Kürek kemiklerin kalkana kadar kıvrıl, yavaşça in.', 'Boynunu elinle çekme.', V],
  'Cable Crunch': ['Makaranın altında diz çök, halatı başının yanında tut. Karnını sıkarak öne kıvrıl, yavaşça dön.', 'Kalçanla oturup kalkma.'],
  'Machine Crunch': ['Otur, pedleri tut. Karnını sıkarak öne kıvrıl, yavaşça dön.', 'Kollarınla çekme.'],
  'Leg Raise': ['Sırtüstü yat, bacaklar düz. Bacaklarını dik olana kadar kaldır, yere değmeden indir.', 'Belin yerden kalkıyorsa dizlerini bük.', V],
  'Hanging Leg Raise': ['Bara asıl. Dizlerini ya da düz bacaklarını kalça hizasına kaldır, yavaşça indir.', 'Sallanma.', V],
  'Reverse Crunch': ['Sırtüstü yat, dizler bükük havada. Kalçanı yerden kaldırıp dizlerini göğsüne çek, yavaşça indir.', 'Bacağını savurma.', V],
  'Russian Twist': ['Otur, gövden hafif geride. Gövdeni sağa sola çevir.', 'Sırtın yuvarlanmasın; yalnızca kolunu değil gövdeni döndür.', V],
  'Cable Woodchopper': ['Makara yukarıda, yan dur. Tutamağı karşı dizine doğru çapraz indir, yavaşça dön.', 'Dönüş gövdeden; iki tarafı da yap.'],
  'Ab Wheel': ['Dizlerinin üstünde tekeri önünde tut. Karnın sıkı, öne uzan, geri çek.', 'Belin çökmeden gidebildiğin kadar git.', V],
  'Pallof Press': ['Makara göğüs hizasında, yan dur. Tutamağı göğsünden öne it, bir an bekle, geri çek.', 'Gövdenin dönmesine izin verme; iki tarafı da yap.'],
  Plank: ['Dirseklerin omzunun altında, vücut düz. Karnını ve kalçanı sıkarak bekle.', 'Belin çökerse süreyi kısalt.'],

  // Kardiyo
  'Koşu Bandı': ['Yavaş yürüyerek başla, birkaç dakikada hızını artır. Sonda yine yavaşla.', 'Tutamaklara asılma; acil durdurma klipsini tak.'],
  'Eğimli Yürüyüş': ['Bandı 5–12 derece eğime al, rahat konuşabildiğin hızda yürü.', 'Tutamağa asılırsan etkisi azalır.'],
  Bisiklet: ['Seleyi, pedal alttayken dizin hafif bükük kalacak yüksekliğe ayarla. Sabit tempoda çevir.', 'Dizin ağrıyorsa seleyi yükselt.'],
  Eliptik: ['Dik dur, kol ve bacakla birlikte sabit tempoda ilerle.', 'Topuğun pedaldan sürekli kalkmasın.'],
  'Kürek Makinesi': ['Sırayla bacağınla it, gövdeni aç, kolunla çek. Dönerken tersini yap.', 'Gücün çoğu bacaktan; sırtın yuvarlanmasın.'],
  'Merdiven Makinesi': ['Dik dur, tam adım at, sabit tempoda çık.', 'Tutamaklara yüklenme.'],
  'İp Atlama': ['Dirsekler gövdende, ipi bileğinle çevir. Parmak ucunda, alçak sıçra.', 'Yumuşak zeminde, kısa aralarla başla.'],
}

// { text, tip } ya da anlatımı olmayan (kullanıcının eklediği) harekette null.
export function howto(ex) {
  const x = HOWTO[ex.name]
  return x ? { text: x[0], tip: x[1] } : null
}
// Kullanıcının kendi eklediği yardımlı makineler adından tanınır.
export const isAssistedName = (ex) => HOWTO[ex.name]?.[2] === 'yardım' || /assisted|yardımlı|destekli/i.test(ex.name)
export const isBodyweightName = (ex) => HOWTO[ex.name]?.[2] === V
