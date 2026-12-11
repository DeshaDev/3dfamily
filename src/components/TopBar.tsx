import React from 'react';

interface TopBarProps {
  onJumpToExport: () => void;
  onOpenStoryProductPage?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  onJumpToExport,
  onOpenStoryProductPage,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-[#F8FAFC]/90 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <a
          href="#top"
          className="font-display text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F766E] rounded"
        >
          عائلة أوتسيمو
        </a>

        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          {onOpenStoryProductPage && (
            <button
              type="button"
              data-testid="switch-to-story-product-btn"
              onClick={onOpenStoryProductPage}
              className="text-[#0F766E] font-bold hover:text-[#115E59] transition-colors duration-150 whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-8 decoration-[#0F766E] cursor-pointer"
            >
              حكاية ولعبة لطفلك
            </button>
          )}
          <a
            href="#sami-studio"
            className="text-[#C82333] font-bold hover:text-[#991B28] transition-colors duration-150 whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-8 decoration-[#C82333]"
          >
            شخصية سامي
          </a>
          <a
            href="#play-game"
            className="text-[#0F766E] font-semibold hover:text-[#115E59] transition-colors duration-150 whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-8 decoration-[#0F766E]"
          >
            العب بالشخصيات
          </a>
          <a
            href="#cinema-studio"
            className="hover:text-slate-950 transition-colors duration-150 whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-8 decoration-[#0F766E]/60"
          >
            المشهد السينمائي
          </a>
          <a
            href="#characters"
            className="hover:text-slate-950 transition-colors duration-150 whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-8 decoration-[#0F766E]/60"
          >
            الشخصيات
          </a>
          <a
            href="#studio"
            className="hover:text-slate-950 transition-colors duration-150 whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-8 decoration-[#0F766E]/60"
          >
            استوديو التوليد
          </a>
          <a
            href="#family-sheet"
            className="hover:text-slate-950 transition-colors duration-150 whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-8 decoration-[#0F766E]/60"
          >
            بطاقة العائلة
          </a>
          <a
            href="#style-guide"
            className="hover:text-slate-950 transition-colors duration-150 whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-8 decoration-[#0F766E]/60"
          >
            دليل الأسلوب
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onJumpToExport}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] active:scale-[0.98] rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
          >
            تصدير العائلة
          </button>
        </div>
      </div>
    </header>
  );
};
