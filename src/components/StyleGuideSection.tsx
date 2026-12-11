import React from 'react';

const PRINCIPLES = [
  {
    index: '٠١',
    title: 'رسم غواش يدوي خارج القوالب المكررة',
    body: 'بدلاً من الرسومات المسطحة المتكررة في أغلب التطبيقات، تعتمد الشخصيات على لمسة فرشاة غواش وملمس ورق قطني دافئ مع خطوط حبر بنّية حيوية تمنح كل شخصية روحاً سينمائية أصلية.',
  },
  {
    index: '٠٢',
    title: 'شخصيات بملامح وأدوات مميّزة',
    body: 'لكل فرد في العائلة هويته الخاصة: آدم بطائرته الورقية وبوصلته، ليلى بدفتر الحكايات وشرائطها التركواز، كريم بنظارته الدائرية ومخططاته، وسلمى بحجابها المزخرف وسلّة النعناع والتين.',
  },
  {
    index: '٠٣',
    title: 'تناسق كامل بين الصور واللعبة والفيلم',
    body: 'تتوحّد لوحة الألوان الغنية (الزعفراني، الرماني، البترولي، والزمردي) عبر البورتريهات واللعبة التفاعلية والمشهد السينمائي المتحرك لتكوين عالم عربي مترابط وفريد.',
  },
];

export const StyleGuideSection: React.FC = () => {
  return (
    <section id="style-guide" className="scroll-mt-20 py-12 sm:py-16 border-t border-slate-200/80 bg-white">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-1.5 pb-8">
          <p className="text-xs font-medium text-slate-500">٠٤. دليل الأسلوب الفني</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
            معايير الهوية الفنية المميّزة للعائلة العربية
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-6 border-t border-slate-200/80">
          {PRINCIPLES.map((item) => (
            <div key={item.index} className="space-y-2.5">
              <p className="font-display text-sm font-bold text-[#0F766E]">{item.index}</p>
              <h3 className="font-display text-lg font-bold text-slate-950">{item.title}</h3>
              <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">{item.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
