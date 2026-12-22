// CSF 3 stories for the LanguageSwitcher (issue #454).
// Same stub approach as DataTable.stories.tsx: written in Component Story
// Format so Storybook picks them up once #97 installs it, and typechecked
// today without @storybook/react.
import type { ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { LanguageSwitcher } from './LanguageSwitcher';

interface Meta {
  title: string;
  component: typeof LanguageSwitcher;
  decorators: ((story: () => ReactNode) => ReactNode)[];
  tags: string[];
}

type StoryObj = { render: () => ReactNode };

function defineMeta(meta: Meta): Meta {
  return meta;
}

function withIntl(locale: string, story: () => ReactNode): ReactNode {
  return (
    <IntlProvider locale={locale} defaultLocale="en" messages={{}} onError={() => undefined}>
      {story()}
    </IntlProvider>
  );
}

const meta = defineMeta({
  title: 'Components/LanguageSwitcher',
  component: LanguageSwitcher,
  decorators: [(story) => withIntl('en', story)],
  tags: ['autodocs'],
});

export default meta;

/** English page: each option carries its own `lang`, so "Español" is read
 * with Spanish pronunciation even though the page is English. */
export const Default: StoryObj = {
  render: () => <LanguageSwitcher />,
};

/** Spanish page: "English" is read with English pronunciation. */
export const SpanishPage: StoryObj = {
  render: () => withIntl('es', () => <LanguageSwitcher />),
};
