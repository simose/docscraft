import React, { forwardRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TweetItem, RenderMode, CardTheme } from '../types';
import { MarkdownBlock } from '../utils/markdown';
import { CARD_THEMES } from '../utils/themePresets';
import { formatCleanTime } from '../utils/parser';

interface TweetCardProps {
  tweet: TweetItem;
  mode: RenderMode;
  showHead: boolean;
  theme?: CardTheme;
}

export const TweetCard = forwardRef<HTMLDivElement, TweetCardProps>(
  ({ tweet, mode, showHead, theme = 'classic' }, ref) => {
    const { t } = useTranslation();
    const { author, units, tickers, images } = tweet;
    const activeTheme = CARD_THEMES[theme] || CARD_THEMES.classic;
    const st = activeTheme.styles;
    const [avatarFailed, setAvatarFailed] = useState(false);
    const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});

    // 头像来源变更时重置失败标记，避免换推文后沿用上一次的失败状态
    React.useEffect(() => {
      setAvatarFailed(false);
      setFailedImages({});
    }, [author.avatarUrl, images]);

    const avatarLetter = (
      author.name
        ? author.name.trim().charAt(0)
        : author.handle
        ? author.handle.replace('@', '').charAt(0)
        : 'X'
    ).toUpperCase();

    const cleanTime = formatCleanTime(author.time);
    const hasAuthorInfo = author.name || author.handle || cleanTime;

    return (
      <article
        ref={ref}
        className={`xcard xcard-theme-${activeTheme.id}`}
        style={{
          width: '100%',
          maxWidth: '560px',
          background: st.background,
          border: st.border,
          borderRadius: '18px',
          padding: '20px 22px 18px',
          fontFamily: st.fontFamily,
          color: st.color,
          boxShadow: st.boxShadow,
          transition: 'background 0.25s ease, border-color 0.25s ease, color 0.25s ease',
          boxSizing: 'border-box',
        }}
      >
        {/* Header */}
        {showHead && hasAuthorInfo && (
          <div
            className="xh"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '11px',
              marginBottom: '14px',
            }}
          >
            <div
              className="xav"
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                flex: '0 0 40px',
                background: author.avatarColor || st.avatarBg || 'linear-gradient(135deg, #ff8a4c, #e14b5a)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '15px',
                boxShadow: '0 1px 4px rgba(0,0,0,0.12)',
                overflow: 'hidden',
              }}
            >
              {author.avatarUrl && !avatarFailed ? (
                <img
                  src={author.avatarUrl}
                  alt={author.name || 'avatar'}
                  crossOrigin="anonymous"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              ) : (
                avatarLetter
              )}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                className="xn"
                style={{
                  fontSize: '14px',
                  fontWeight: 700,
                  lineHeight: 1.35,
                  color: st.authorNameColor,
                }}
              >
                {author.name || (author.handle ? author.handle : t('url.author'))}
              </div>
              {(author.handle || cleanTime) && (
                <div
                  className="xs"
                  style={{
                    fontSize: '12px',
                    color: st.authorHandleColor,
                    marginTop: '2px',
                  }}
                >
                  {[author.handle, cleanTime].filter(Boolean).join(' · ')}
                </div>
              )}
            </div>
            {cleanTime && !author.handle && (
              <div
                className="xt"
                style={{
                  fontSize: '11.5px',
                  color: st.timeColor,
                  marginLeft: 'auto',
                  whiteSpace: 'nowrap',
                }}
              >
                {cleanTime}
              </div>
            )}
          </div>
        )}

        {/* Paragraph Units */}
        <div className="units-container">
          {units.map((u, idx) => {
            if (mode === 'en') {
              const text = u.en || u.zh;
              if (!text) return null;
              return (
                <div
                  key={u.id || idx}
                  className="unit"
                  style={{
                    fontSize: '15px',
                    lineHeight: 1.75,
                    color: st.unitEnColor,
                    wordBreak: 'break-word',
                    marginTop: idx > 0 ? '13px' : '0',
                  }}
                >
                  <div className="en" style={{ whiteSpace: 'normal' }}>
                    <MarkdownBlock text={text} />
                  </div>
                </div>
              );
            }

            if (mode === 'zh') {
              const text = u.zh || u.en;
              if (!text) return null;
              return (
                <div
                  key={u.id || idx}
                  className="unit zh"
                  style={{
                    fontSize: '14.5px',
                    lineHeight: 1.8,
                    color: st.unitEnColor,
                    wordBreak: 'break-word',
                    marginTop: idx > 0 ? '13px' : '0',
                  }}
                >
                  <MarkdownBlock text={text} />
                </div>
              );
            }

            // Both mode (译文对照)
            if (!u.en && !u.zh) return null;

            // If both English and Chinese exist and are different, render bilingual layout
            if (u.en && u.zh && u.en.trim() !== u.zh.trim()) {
              return (
                <div
                  key={u.id || idx}
                  className="unit"
                  style={{
                    fontSize: '15px',
                    lineHeight: 1.75,
                    color: st.unitEnColor,
                    wordBreak: 'break-word',
                    marginTop: idx > 0 ? '13px' : '0',
                  }}
                >
                  <div className="en" style={{ whiteSpace: 'normal', color: st.unitEnColor }}>
                    <MarkdownBlock text={u.en} />
                  </div>
                  <div
                    className="zh"
                    style={{
                      marginTop: '7px',
                      fontSize: '14.5px',
                      lineHeight: 1.8,
                      color: st.unitZhColor,
                    }}
                  >
                    <MarkdownBlock text={u.zh} />
                  </div>
                </div>
              );
            }

            // If only one language exists (e.g. single-language markdown)
            const singleText = u.zh || u.en;
            return (
              <div
                key={u.id || idx}
                className="unit"
                style={{
                  fontSize: '15px',
                  lineHeight: 1.75,
                  color: st.unitEnColor,
                  wordBreak: 'break-word',
                  marginTop: idx > 0 ? '13px' : '0',
                }}
              >
                <div className="en" style={{ whiteSpace: 'normal', color: st.unitEnColor }}>
                  <MarkdownBlock text={singleText} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Tweet Images — 垂直堆叠，每张图等比缩放：宽度小于文本域则保持原尺寸，超过则缩到文本域宽 */}
        {images && images.length > 0 && (
          <div
            className="tweet-images"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              marginTop: '14px',
            }}
          >
            {images.map((src, idx) =>
              failedImages[idx] ? null : (
                <img
                  key={`${src}-${idx}`}
                  src={src}
                  alt={`image-${idx + 1}`}
                  crossOrigin="anonymous"
                  referrerPolicy="no-referrer"
                  onError={() => setFailedImages((prev) => ({ ...prev, [idx]: true }))}
                  style={{
                    width: 'auto',
                    maxWidth: '100%',
                    height: 'auto',
                    maxHeight: 'none',
                    objectFit: 'contain',
                    borderRadius: '12px',
                    border: `1px solid ${st.dividerColor}`,
                    display: 'block',
                    alignSelf: 'flex-start',
                  }}
                />
              )
            )}
          </div>
        )}

        {/* Tickers Chips */}
        {tickers && tickers.length > 0 && (
          <>
            <div
              className="divider"
              style={{
                height: '1px',
                background: st.dividerColor,
                margin: '15px 0 10px',
              }}
            />
            <div
              className="chips"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '6px',
                marginTop: '4px',
              }}
            >
              {tickers.map((tk, idx) => (
                <span
                  key={idx}
                  className="chip"
                  style={{
                    fontSize: '11.5px',
                    fontWeight: 600,
                    color: st.chipColor,
                    background: st.chipBg,
                    border: `1px solid ${st.chipBorder}`,
                    borderRadius: '20px',
                    padding: '2px 9px',
                    display: 'inline-flex',
                    alignItems: 'center',
                  }}
                >
                  {tk}
                </span>
              ))}
            </div>
          </>
        )}
      </article>
    );
  }
);

TweetCard.displayName = 'TweetCard';
