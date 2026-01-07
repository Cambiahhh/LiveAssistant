import React, { useEffect, useRef } from 'react';
import { Comment } from '../types';

interface DanmakuAreaProps {
  comments: Comment[];
}

export const DanmakuArea: React.FC<DanmakuAreaProps> = ({ comments }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [comments]);

  return (
    <div 
      className="absolute bottom-0 left-0 w-[75%] h-[40%] flex flex-col justify-end p-4 z-10 mask-image-gradient"
      style={{
        maskImage: 'linear-gradient(to bottom, transparent, black 20%)',
        WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 20%)'
      }}
    >
      <div 
        ref={scrollRef}
        className="overflow-y-auto no-scrollbar flex flex-col gap-2 pb-16"
      >
        <div className="bg-yellow-500/80 backdrop-blur-sm self-start px-3 py-1 rounded-lg text-xs font-bold mb-2 shadow-sm text-black">
          系统公告: 欢迎来到直播间！严禁违规内容。
        </div>

        {comments.map((comment) => (
          <div key={comment.id} className="animate-fade-in-up">
            {comment.isGift ? (
              <div className="bg-gradient-to-r from-purple-500/80 to-pink-500/80 backdrop-blur-md rounded-full px-3 py-1.5 self-start inline-block border border-white/20 shadow-md">
                 <span className="font-bold text-yellow-200 text-sm">{comment.username}</span>
                 <span className="text-white text-xs ml-1">送出了 {comment.giftName || '爱心'}</span>
                 <span className="text-xl ml-1">🎁</span>
              </div>
            ) : (
              <div className="bg-black/30 backdrop-blur-sm rounded-xl px-3 py-1.5 self-start inline-block text-sm shadow-sm max-w-[95%] break-words">
                <span className={`font-bold mr-1.5 text-${comment.color || 'blue-300'} opacity-90`}>
                  {comment.username}:
                </span>
                <span className="text-white/95 leading-relaxed font-medium">
                  {comment.content}
                </span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
