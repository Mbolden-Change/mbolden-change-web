import { PageBuilder as PageBuilderType } from '@/sanity/types';
import componentMap from '@/components/componentMap';
import { findPageHeadingIndex, type PageBuilderBlockLayoutProps } from '@/lib/pageBuilderLayout';

type PageBuilderProps = {
  content: PageBuilderType;
};

export function PageBuilder({ content }: PageBuilderProps) {
  if (!Array.isArray(content)) {
    return null;
  }

  // A switched-off Campaign Banner or Video Feature renders nothing, so it
  // mustn't count as a block either: the blocks around it lay out as if it
  // weren't there.
  content = content.filter(
    (block) =>
      !((block._type === 'campaignBanner' || block._type === 'videoFeature') && !block.enabled),
  ) as PageBuilderType;

  const lastIndex = content.length - 1;
  const pageHeadingIndex = findPageHeadingIndex(content);

  return (
    <main id="as-main">
      {content.map((block, index) => {
        const Component =
          componentMap[block._type] || (() => <div>Block not found</div>);

        const layout: PageBuilderBlockLayoutProps = {
          prevBlockType: content[index - 1]?._type,
          nextBlockType: content[index + 1]?._type,
          isFirstBlock: index === 0,
          isLastBlock: index === lastIndex,
          isBeforePageHeading: index < pageHeadingIndex,
        };

        return (
          <Component
            key={block._key}
            {...block}
            componentIndex={index}
            {...layout}
          />
        );
      })}
    </main>
  );
}
