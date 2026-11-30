/**
 * TwoMe — Kontekstual Demo/Mock Simulyasiya Mühərriki (mockEngine.js)
 * Andromeda & Macellan yolları və 8 ölçülü xarakter profili ilə işləyir.
 */
(function (global) {
  "use strict";

  const TwoMe = (global.TwoMe = global.TwoMe || {});

  function shortLabel(text, max) {
    const limit = max || 46;
    const clean = String(text || "").replace(/\s+/g, " ").trim();
    return clean.length <= limit ? clean : clean.slice(0, limit - 1).trim() + "…";
  }

  function generateMockQuestions(params) {
    const topic = params.topic;
    const optionA = params.optionA;
    const optionB = params.optionB;
    const profile = params.profile;
    const tLow = (topic + " " + optionA + " " + optionB).toLowerCase();

    if (tLow.includes("startap") || tLow.includes("iş") || tLow.includes("maaş") || tLow.includes("karyera")) {
      return {
        question1: "Bu yolayrıcında səni ən çox qorxudan hansıdır: maddi sabitliyi itirmək, yoxsa illər sonra «kaş cəhd edərdim» peşmanlığı ilə yaşamaq?",
        hints1: [
          "Yığımımın tez bitməsi qorxudur",
          "Potensialımı xərcləməmək daha çox qorxudur",
          "Uğursuz olsam ətrafın reaksiyasından çəkinirəm"
        ],
        question2: "Bu addımı həqiqətən öz daxili azadlığın üçün atmaq istəyirsən, yoxsa hazırkı mühitdəki yorğunluqdan qaçmaq üçün?",
        hints2: [
          "Öz məhsulumu qurmaq çoxdankı hədəfimdir",
          "Hazırkı işimdə inkişaf dayanıb",
          "Həm azadlıq, həm də daha böyük qazanc istəyirəm"
        ]
      };
    }

    if (tLow.includes("xaric") || tLow.includes("köç") || tLow.includes("ölkə")) {
      return {
        question1: "Yeni ölkədə sıfırdan başlamağın tənhalığı səni daha çox sıxır, yoxsa olduğun yerdə eyni dövrədə qalmaq hissi?",
        hints1: [
          "Sosial çevrəmdən uzaq düşmək çətindir",
          "Yerimdə saymaq məni daha çox yorur",
          "Adaptasiya dövründəki maddi gərginlik"
        ],
        question2: "Bu qərarı öz gələcək kimliyinə görə verirsən, yoxsa başqalarının «uğurlu həyat» standartına uyğunlaşmaq üçün?",
        hints2: [
          "Tamamilə öz qlobal təcrübəm üçün",
          "Ailəm ilə öz istəyim arasında qalmışam",
          "Daha geniş peşəkar mühit axtarıram"
        ]
      };
    }

    const socialHigh = ((profile && profile.sliders && profile.sliders.social) || 40) > 58;
    return {
      question1: "«" + shortLabel(topic, 55) + "» qərarında səni ən çox qorxudan gizli risk və ya itki nədir?",
      hints1: [
        "Yanlış seçim edib vaxt itirmək",
        "Maddi və emosional tarazlığın pozulması",
        "Geri dönüş yolunun bağlanması"
      ],
      question2: socialHigh
        ? "Əgər bu qərarı heç kim bilməsəydi və heç kim mühakimə etməsəydi, yenə də eyni tərəddüddə qalardın?"
        : "Bunu həqiqətən öz uzunmüddətli hədəfinə görə edirsən, yoxsa qısamüddətli narahatlıqdan qaçmaq üçün?",
      hints2: [
        "Öz daxili standartıma görə edirəm",
        "Başqalarının gözləntisi mənə təsir edir",
        "Qeyri-müəyyənlik qərarımı gecikdirir"
      ]
    };
  }

  function generateMockUniverse(params) {
    const optionA = params.optionA;
    const optionB = params.optionB;
    const context = params.context || {};
    const answers = params.answers || {};
    const profile = params.profile || {};
    const sliders = profile.sliders || {};

    const labelA = shortLabel(optionA, 38);
    const labelB = shortLabel(optionB, 38);
    const riskScore = sliders.risk != null ? sliders.risk : 50;
    const horizonScore = sliders.horizon != null ? sliders.horizon : 60;
    const ambitionScore = sliders.ambition != null ? sliders.ambition : 60;
    const priority = context.priority || "İnkişaf";

    const inferredTags = [];
    if (String(answers.a1 || "").toLowerCase().includes("peşman")) {
      inferredTags.push("Peşmanlıqdan qaçan vizyoner");
    } else {
      inferredTags.push("Strateji ehtiyatlılıq");
    }
    if (priority === "İnkişaf") inferredTags.push("Böyümə aclığı yüksək");
    if (priority === "Pul") inferredTags.push("Maliyyə rıçaqlarına həssas");
    if (priority === "Rahatlıq") inferredTags.push("Daxili hüzuru qoruyan");
    if (priority === "Münasibətlər") inferredTags.push("İnsan bağlarına sadiq");

    const stressBaseA = Math.max(20, Math.min(75, 42 - Math.round((riskScore - 50) * 0.2)));
    const stressBaseB = Math.max(35, Math.min(92, 72 - Math.round((riskScore - 50) * 0.15)));

    return {
      inferredTags: inferredTags,
      scenarios: {
        realistic: {
          synthesis:
            "Realist ssenaridə Andromeda («" +
            labelA +
            "») ilk aylarda proqnozlaşdırıla bilən ritm və aşağı stress versə də, 1-ci ilin sonunda «görəsən Macellan yolunu seçsəydim nə olardı?» sualı yenidən baş qaldırır. Macellan («" +
            labelB +
            "») isə ilk 30 gündə ciddi intizam və büdcə təzyiqi yaradır, lakin " +
            priority.toLowerCase() +
            " prioritetinə uyğun daha dik böyümə əyrisi açır.",
          metrics: {
            stress: { a: stressBaseA, b: stressBaseB },
            financial: { a: 66, b: ambitionScore > 60 ? 78 : 72 },
            regret: { a: horizonScore > 55 ? 64 : 38, b: 34 },
            reversibility: { a: 78, b: 52 }
          },
          pathA: {
            d1: {
              headline: "Rahat nəfəs və tanış nizam",
              summary: "Andromeda («" + labelA + "») qərarından dərhal sonra qeyri-müəyyənlik dumanı çəkilir; təhlükəsiz zonada qalmağın sakitliyi hiss olunur.",
              mood: "Sakitləşmiş · 72% əminlik",
              dailyReality: "Gündəlik rutin pozulmur, maliyyə və zaman planın tam nəzarətində qalır.",
              emotionalState: "Qısamüddətli yüngüllük var, amma axşam saatlarında Macellan yolunun həyəcanı ağlından keçir.",
              turningPoint: "Özünə bu yolda durğunlaşmamaq üçün əlavə şəxsi hədəf qoyub-qoymamağın həlledici olacaq."
            },
            m1: {
              headline: "Sabit ritm, gizli sual işarələri",
              summary: "İlk ay tamamlandıqda sistem saat kimi işləyir, lakin yenilik aclığı və təkrarlanan günlər enerjini bir qədər aşağı salır.",
              mood: "Sabit · 58% həyəcan",
              dailyReality: "Büdcə (" + (context.budget || "Orta balans") + ") qorunur, kəskin sürprizlər yoxdur.",
              emotionalState: "Təhlükəsizlik ehtiyacın ödənilib, lakin potensialının yalnız bir hissəsini işlətdiyini hiss edirsən.",
              turningPoint: "Komfort zonasının tələyə çevrilməməsi üçün paralel bacarıq və ya əlavə layihə başlatmaq anı."
            },
            y1: {
              headline: "Möhkəm təməl, ölçülü irəliləyiş",
              summary: "1 il sonra maddi və sosial mövqeyin qorunub və tədricən artıb; böyük böhran yaşamamısan, amma sıçrayış da məhdud qalıb.",
              mood: "Təmkinli · Orta məmnunluq",
              dailyReality: "Ehtiyat fondun böyüyüb, lakin böyük dəyişiklik üçün yenə eyni yolayrıcına yaxınlaşırsan.",
              emotionalState: "Sabitliyə görə minnətdarsan, fəqət içində hələ də sınanmamış Macellan yolunun marağı qalır.",
              turningPoint: "Topladığın resursla növbəti il daha az riskli keçid etmək imkanı."
            }
          },
          pathB: {
            d1: {
              headline: "Adrenalin dalğası və yeni üfüq",
              summary: "Macellan («" + labelB + "») qərarı ilk gündə həm güclü həyəcan, həm də məsuliyyət təlaşı yaradır; bütün diqqətin bir nöqtəyə toplanır.",
              mood: "Yüksək enerji · Həyəcanlı",
              dailyReality: "İlk gündən vaxt və xərc siyahısını yenidən cızırsan; artıq hər saatın birbaşa çəkisi var.",
              emotionalState: "Qorxu və azadlıq hissi eyni anda pik həddədir.",
              turningPoint: "İlk 72 saatda emosional eyforiyanı konkret həftəlik icra sisteminə çevirmək."
            },
            m1: {
              headline: "İlk real maneə və xarakter sınağı",
              summary: "1-ci ayın sonunda romantik gözləntilər yerini çətin praktik detallara verir; bəzi şeylər planladığından yavaş gedir.",
              mood: "Gərgin · Fokuslanmış",
              dailyReality: "Gözlənilməz xərclər və gecikmələr səbrini yoxlayır, amma hər həftə yeni şeylər öyrənirsən.",
              emotionalState: "Bəzən gecələr «Andromeda yolunda qalsaydım indi rahat idim» fikri gəlsə də, səhər yenidən davam edirsən.",
              turningPoint: "İlk kiçik uğur siqnalını tutub strategiyanı sərt şəkildə sadələşdirmək."
            },
            y1: {
              headline: "Tamam fərqli miqyas və yetkinlik",
              summary: "1 il sonra həm səriştən, həm də özünə inamın əvvəlki versiyandan qat-qat üstündür; çətinliklər səni sındırmayıb, yeni qapılar açıb.",
              mood: "Qürurlu · Təcrübəli",
              dailyReality: "Qazanc və nəticələr artıq sənin birbaşa qərarlarından asılıdır; müstəqil oyunçuya çevrilmisən.",
              emotionalState: "Yorğunluq olub, amma «heç olmasa cəhd etdim və bacardım» rahatlığı əvəzsizdir.",
              turningPoint: "Qurulan sistemi tək daşımaqdan dayanıqlı modelə keçirmək."
            }
          }
        },

        best: {
          synthesis: "Ən yaxşı ssenaridə Andromeda gözlənilməz daxili yüksəliş və aşağı stresslə güclü kapital toplamağa imkan verir. Macellan isə doğru zamanlama sayəsində eksponensial sıçrayış yaradaraq həm maddi, həm də şəxsi azadlıq hədəfini vaxtından tez reallaşdırır.",
          metrics: {
            stress: { a: 24, b: 48 },
            financial: { a: 78, b: 94 },
            regret: { a: 28, b: 12 },
            reversibility: { a: 88, b: 74 }
          },
          pathA: {
            d1: {
              headline: "Aydın fokus və daxili güc",
              summary: "Andromeda yolunu passiv qalmaq kimi deyil, güclü baza qurmaq strategiyası kimi qəbul edirsən.",
              mood: "Tam arxayın · İnamlı",
              dailyReality: "Mövcud resurslardan maksimum faydalanmaq üçün yeni şərtlər razılaşdırırsan.",
              emotionalState: "Zehnin tam açıqdır, tərəddüd enerjisi yaradıcı işə yönəlir.",
              turningPoint: "Sabitliyi passivlik yox, sıçrayış tramplini etmək qərarı."
            },
            m1: {
              headline: "Yeni səlahiyyət və əlavə dəyər",
              summary: "1 ay ərzində mövcud mühitdə gözlənilməz fürsət açılır və mövqeyin daha da güclənir.",
              mood: "Yüksələn · Motivasiyalı",
              dailyReality: "Gəlir və nüfuz artır, şəxsi vaxtın isə qorunur.",
              emotionalState: "Tələsik riskə getmədiyin üçün öz soyuqqanlılığına təşəkkür edirsən.",
              turningPoint: "Artan ehtiyatı ağıllı şəkildə gələcək hədəflərə yönləndirmək."
            },
            y1: {
              headline: "Təhlükəsiz zirvə və güclü ehtiyat",
              summary: "1 ilin tamamında həm maliyyə yastığın ikiqat böyüyüb, həm də nüfuzlu mövqe qazanmısan.",
              mood: "Məmnun · Güclü",
              dailyReality: "Artıq istənilən yeni təşəbbüsü heç bir maddi qorxu olmadan başlada biləcək gücdəsən.",
              emotionalState: "Səbirli strategiyanın bəhrəsini tam görürsən.",
              turningPoint: "Növbəti böyük mərhələyə sıfır təzyiqlə keçid."
            }
          },
          pathB: {
            d1: {
              headline: "Cəsarətli start və güclü dəstək",
              summary: "Macellan yolunu seçdiyin ilk gündən gözləmədiyin doğru insanlar və imkanlar qarşına çıxır.",
              mood: "İlhamlanmış · Cəsarətli",
              dailyReality: "İlk addımlar sürətlə nəticə verir, tərəddüdlər arxada qalır.",
              emotionalState: "Öz həyatının sükanı arxasında olmağın verdiyi saf enerji.",
              turningPoint: "İlk fürsəti gecikmədən real razılaşmaya çevirmək."
            },
            m1: {
              headline: "Erkən təsdiq və sürətlənmə",
              summary: "İlk 30 gündə ilkin hədəflər aşılır; seçimin doğru olduğu rəqəmlərlə təsdiqlənir.",
              mood: "Coşqulu · İntizamlı",
              dailyReality: "Gərgin iş rejimi var, lakin gələn müsbət nəticələr yorğunluğu unutdurur.",
              emotionalState: "Öz potensialına olan inamın maksimum həddə çatır.",
              turningPoint: "Erkən uğuru qorumaq üçün sistemli intizam qurmaq."
            },
            y1: {
              headline: "Kvant sıçrayışı və tam müstəqillik",
              summary: "1 il əvvəl xəyal kimi görünən hədəf artıq gündəlik reallığındır; həm qazanc, həm də azadlıq qazanılıb.",
              mood: "Qalib · Azad",
              dailyReality: "Əvvəlki çərçivədən bir neçə pillə yuxarıda, öz şərtlərinlə fəaliyyət göstərirsən.",
              emotionalState: "Həyatının ən cəsarətli və ən doğru qərarını verdiyini bilirsən.",
              turningPoint: "Uğuru uzunmüddətli aktivə çevirmək."
            }
          }
        },

        worst: {
          synthesis: "Riskli ssenaridə Andromeda xroniki durğunluğa və «qaçırılmış fürsət» yanğısına çevrilir. Macellan yolunda isə hazırlıqsız xərclər və gecikən nəticələr həm büdcəni, həm də psixoloji dözümlülüyü ciddi sınağa çəkir.",
          metrics: {
            stress: { a: 62, b: 91 },
            financial: { a: 44, b: 28 },
            regret: { a: 84, b: 68 },
            reversibility: { a: 55, b: 31 }
          },
          pathA: {
            d1: {
              headline: "Süni rahatlıq və içdəki sızıltı",
              summary: "Qərarı təxirə salıb Andromeda yolunda qalmaq ilk gündən «qorxdum» hissi yaradır.",
              mood: "Tərəddüdlü · Sıxılmış",
              dailyReality: "Hər şey əvvəlki kimidir, amma artıq əvvəlki məmnunluq yoxdur.",
              emotionalState: "Öz istəyini boğmağın yaratdığı səssiz narahatlıq.",
              turningPoint: "Motivasiya itkisinin gündəlik performansa sirayət etməsi."
            },
            m1: {
              headline: "Motivasiya aşınması",
              summary: "1 ay sonra başqalarının irəli getdiyini gördükcə mövcud mühit daha dar görünməyə başlayır.",
              mood: "Yorğun · Narazı",
              dailyReality: "Gündəlik öhdəliklər ağır yük kimi hiss olunur, məhsuldarlıq düşür.",
              emotionalState: "Təhlükəsizlik artıq rahatlıq yox, durğunluq hissi verir.",
              turningPoint: "Yanma (burnout) əlamətlərinin başlaması."
            },
            y1: {
              headline: "İtirilmiş 1 il və dərin peşmanlıq",
              summary: "1 il keçib, şərtlər isə daha da sərtləşib; indi başlamaq 1 il əvvəlkindən daha çətindir.",
              mood: "Peşman · Durğun",
              dailyReality: "İnflyasiya və dəyişən bazar şərtləri sabitliyin dəyərini azaldıb.",
              emotionalState: "«Keçən il başlasaydım, indi harada idim?» sualı tez-tez təkrarlanır.",
              turningPoint: "Məcburi və daha gecikmiş dəyişiklik qərarı."
            }
          },
          pathB: {
            d1: {
              headline: "Plansız sıçrayış və xaos",
              summary: "Kifayət qədər ehtiyat plan olmadan Macellan yoluna girmək ilk gündən kəskin təzyiq yaradır.",
              mood: "Təlaşlı · Gərgin",
              dailyReality: "Gözlənilmədən çıxan detallar vaxtını udur.",
              emotionalState: "Qərarın ağırlığı yuxu rejiminə belə təsir edir.",
              turningPoint: "Emosional panikada səhv xərc qərarları vermək riski."
            },
            m1: {
              headline: "Büdcə əriməsi və təcrid",
              summary: "İlk ayda gözlənilən nəticə gecikir, ehtiyatlar isə planlaşdırılandan 2 dəfə tez azalır.",
              mood: "Yüksək stress · Yorğun",
              dailyReality: "Hər gün yanğın söndürmə rejimində keçir, yaxın çevrədən təzyiq artır.",
              emotionalState: "Öz qərarını sorğulamağa və geri çəkilməyi düşünməyə başlayırsan.",
              turningPoint: "Zərəri vaxtında dayandırmaq (pivot) və ya əlavə resurs tapmaq məcburiyyəti."
            },
            y1: {
              headline: "Ağır dərs və məcburi bərpa",
              summary: "1 il sonra hədəf tam alınmayıb və maddi itkiləri bərpa etmək üçün yenidən sabit baza axtarırsan.",
              mood: "Tükənmiş · Lakin bərkimiş",
              dailyReality: "Maddi ehtiyat sıfırlanıb, yenidən qurulanma dövrü başlayıb.",
              emotionalState: "Ağrılı təcrübə olsa da, sərhədlərini və bazarı dərindən öyrənmisən.",
              turningPoint: "Bu təcrübəni daha ağıllı ikinci cəhdə çevirmək."
            }
          }
        }
      },
      openingMessages: {
        a: "Salam. Mən sənin 1 il sonrakı Andromeda versiyanam — yəni «" + labelA + "» yolunu seçən özün. Burada həyat daha sakit və proqnozlaşdırılandır, amma bilməli olduğun nüanslar var. Nəyi bilmək istəyirsən?",
        b: "Salam! Mən 1 il sonradan — Macellan («" + labelB + "») yoluna girən versiyanam. Bu 1 il heç də asan keçmədi, amma indi tamam başqa nöqtədəyəm. Ürəyində nə sual varsa, açıq soruş."
      }
    };
  }

  function generateMockFutureReply(params) {
    const isA = params.branch === "A";
    const tone = params.tone;
    const decision = params.decision;
    const optName = shortLabel(isA ? decision.optionA : decision.optionB, 42);
    const qLow = String(params.message || "").toLowerCase();

    if (tone === "blunt") {
      if (isA) {
        if (qLow.includes("peşman") || qLow.includes("yat")) {
          return "Açıq danışacağam: gecələr maddi qorxudan oyanmıram, amma həftədə ən azı iki dəfə «görəsən Macellan yoluna cəsarət etsəydim indi kim idim?» deyə özümü yeyirəm. «" + optName + "» səni qorudu, amma bir az da kiçiltdi. Əgər bu yolu seçsən, özünü aldatma — rahatlığa öyrəşmək çox sürətlidir.";
        }
        return "Özümüzü aldatmayaq: Andromeda («" + optName + "») səni fırtınadan saxladı, amma böyük sıçrayış da vermədi. Stressim azdır, büdcəm qaydasındadır, fəqət içindəki o narahat enerji hələ də sönməyib. Təhlükəsizlik istəyirsənsə gəl, amma möcüzə gözləmə.";
      }
      if (qLow.includes("peşman") || qLow.includes("yat")) {
        return "Tam dürüst olum? İlk 3 ay yuxusuz gecələrim çox oldu, hətta iki dəfə «niyə rahatlığımı pozdum?» dedim. Amma 1 ilin tamamında heç bir peşmanlığım yoxdur. Macellan («" + optName + "») məni əzib yenidən yığdı. Qorxaq davranma, amma kor-koranə də atılma — azı 3-4 aylıq ehtiyat planla gəl.";
      }
      return "Sərt həqiqət budur: Macellan («" + optName + "») yolunda ilk aylarda heç kim sənə əl çalmır, təzyiq birbaşa çiyinlərindədir. Amma 1 il sonra aynaya baxanda gördüyüm güclü insan buna dəyərdi. Hazırlıqsız gəlsən yanarsan, intizamla gəlsən qazanacaqsan.";
    }

    if (tone === "analytical") {
      if (isA) {
        return "Rəqəmlərlə ifadə etsəm: Andromeda («" + optName + "») yolunda 12 ay ərzində gəlir volatilliyi aşağı (≈15%), psixoloji yüklənmə isə idarəolunan səviyyədə qaldı. Lakin alternativ dəyər (opportunity cost) yüksəkdir — böyümə sürəti xətti xarakter daşıyır. Ehtiyat resursun azdırsa, Andromeda 6–9 aylıq bufer kimi məntiqlidir.";
      }
      return "1 illik dataya baxsaq: Macellan («" + optName + "») qərarı ilk rübdə xərcləri və stress indeksini ~40% artırdı, lakin 6-cı aydan sonra öyrənmə sürəti və potensial gəlir tavanı Andromeda yolunu üstələdi. Əsas şərt: riskləri mərhələlərə bölmək və ilk 60 gündə ölçülə bilən hədəflər qoymaqdır.";
    }

    if (isA) {
      return "Özünə qarşı çox sərt olma. Andromeda («" + optName + "») yolunu seçməyim qorxaqlıq deyildi — nəfəs almağa və güclənməyə ehtiyacımız var idi. Bu 1 ildə özümü toparladım və təməlimi möhkəmləndirdim. Hansı yolu seçsən də, sən vəziyyəti idarə edə biləcək qədər ağıllısan.";
    }
    return "Bugünkü həyəcanını və qorxunu çox yaxşı xatırlayıram. Macellan («" + optName + "») addımını atanda əllərimiz əsirdi, amma düşündüyündən qat-qat dözümlü çıxdıq! Çətin günlər oldu, lakin hər maneədən sonra özümüzlə fəxr etdik. Özünə güvən — içindəki o qığılcım boşuna deyil.";
  }

  TwoMe.mockEngine = {
    generateMockQuestions: generateMockQuestions,
    generateMockUniverse: generateMockUniverse,
    generateMockFutureReply: generateMockFutureReply
  };
})(window);
