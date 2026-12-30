import { GithubLogo, Heart } from '@phosphor-icons/react';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const REPO_URL = 'https://github.com/Levertize/kirimlan';

interface FooterCreditProps {
  className?: string;
}

export function FooterCredit({ className }: FooterCreditProps) {
  const { locale } = useI18n();

  return (
    <footer
      className={cn(
        'mx-auto flex w-full max-w-[1440px] items-center justify-center px-4 pb-5 pt-2 text-[12.5px] text-[var(--text-secondary)]',
        className,
      )}
    >
      <a
        href={REPO_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 rounded-full border border-transparent px-3 py-1 transition-colors hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
      >
        <GithubLogo size={15} weight="bold" aria-hidden="true" />
        <span>
          {locale === 'id' ? 'Dibikin oleh' : 'Made by'}{' '}
          <strong className="font-semibold text-[var(--text-primary)]">Levertize</strong>{' '}
          {locale === 'id' ? 'with love' : 'with love'}
        </span>
        <Heart
          size={13}
          weight="fill"
          className="text-[var(--accent-signal)] shrink-0"
          aria-hidden="true"
        />
      </a>
    </footer>
  );
}
