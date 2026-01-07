import React, { useState, useEffect, useRef, useCallback } from 'react';
import { generateAudienceReaction } from './services/geminiService';
import { getMockComment } from './services/mockComments';
import { useSpeechRecognition } from './hooks/useSpeechRecognition';
import { DanmakuArea } from './components/DanmakuArea';
import { FloatingHearts } from './components/FloatingHearts';
import { Comment, StreamStatus, StreamStats, Scenario, TranscriptItem } from './types';

// Placeholder avatars
const AVATARS = [
  'https://picsum.photos/50/50?random=1',
  'https://picsum.photos/50/50?random=2',
  'https://picsum.photos/50/50?random=3',
  'https://picsum.photos/50/50?random=4',
  'https://picsum.photos/50/50?random=5',
  'https://picsum.photos/50/50?random=6',
];

const getColorForSentiment = (sentiment?: string) => {
  switch (sentiment) {
    case 'positive': return 'text-pink-300';
    case 'excited': return 'text-yellow-300';
    case 'negative': return 'text-gray-400';
    case 'curious': return 'text-blue-200';
    default: return 'text-white/90';
  }
};

const formatTime = (ms: number) => {
  const seconds = Math.floor((ms / 1000) % 60);
  const minutes = Math.floor((ms / (1000 * 60)) % 60);
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
};

const getCurrentTimestamp = () => {
    const now = new Date();
    return now.toLocaleTimeString();
};

const App: React.FC = () => {
  // Application State
  const [status, setStatus] = useState<StreamStatus>(StreamStatus.IDLE);
  const [scenario, setScenario] = useState<Scenario>(Scenario.CHATTING);
  const [positivity, setPositivity] = useState<number>(60); // 0 - 100
  const [showSettings, setShowSettings] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Live Stream Data
  const [stats, setStats] = useState<StreamStats>({ viewers: 0, likes: 0, diamonds: 0 });
  const [comments, setComments] = useState<Comment[]>([]);
  const [transcript, setTranscript] = useState<TranscriptItem[]>([]);
  const [heartTrigger, setHeartTrigger] = useState(0); 
  const [lastSpoken, setLastSpoken] = useState<string>("");
  const [inputText, setInputText] = useState("");
  const [startTime, setStartTime] = useState<number>(0);
  const [endTime, setEndTime] = useState<number>(0);

  // Refs for State Management & Cleanup
  const lastCommentTimeRef = useRef<number>(Date.now());
  const lastSpokenTimeRef = useRef<number>(Date.now());
  const videoRef = useRef<HTMLVideoElement>(null);
  const processingRef = useRef(false);
  
  // Critical: Refs to track liveness synchronously and clear timeouts
  const isLiveRef = useRef(false); 
  const timeoutsRef = useRef<number[]>([]);

  // --- Helper Functions ---

  const addToTranscript = (role: 'Streamer' | 'Audience' | 'System', content: string, username?: string) => {
    setTranscript(prev => [...prev, {
      timestamp: getCurrentTimestamp(),
      role,
      username,
      content
    }]);
  };

  const addComment = (c: Partial<Comment>) => {
    // Double check liveness before modifying state
    if (!isLiveRef.current) return;

    const newComment: Comment = {
      id: Math.random().toString(36).substr(2, 9),
      username: c.username || `User_${Math.floor(Math.random() * 999)}`,
      avatar: c.avatar || AVATARS[Math.floor(Math.random() * AVATARS.length)],
      content: c.content || "...",
      isGift: c.isGift || false,
      giftName: c.giftName,
      color: c.color || 'text-white/90',
      isStreamer: c.isStreamer
    };
    setComments(prev => [...prev, newComment]);
    lastCommentTimeRef.current = Date.now();
    
    // Also add audience comments to transcript here to capture them in real-time
    if (!c.isStreamer) {
       addToTranscript('Audience', c.content || "...", c.username);
    }
  };

  const processStreamerInput = async (text: string) => {
    if (!text.trim()) return;
    if (!isLiveRef.current) return;
    
    // Update UI
    setLastSpoken(text);
    lastSpokenTimeRef.current = Date.now();
    addToTranscript('Streamer', text);

    // Call AI
    const result = await generateAudienceReaction(text, scenario, positivity);
    
    // Check liveness again after await
    if (!isLiveRef.current) return;

    if (result.comments && result.comments.length > 0) {
      result.comments.forEach((c, index) => {
        // Schedule comments
        const timerId = setTimeout(() => {
          if (!isLiveRef.current) return; // Final safety check inside timeout

          addComment({
            username: c.username,
            content: c.content,
            isGift: c.isGift,
            giftName: c.giftName,
            color: getColorForSentiment(c.sentiment),
          });
          
          if (c.isGift || c.sentiment === 'excited') {
            setHeartTrigger(prev => prev + 1);
            setStats(prev => ({
              ...prev,
              likes: prev.likes + Math.floor(Math.random() * 20) + 5,
              diamonds: c.isGift ? prev.diamonds + (c.giftName === '火箭' ? 100 : 10) : prev.diamonds
            }));
          } else if (c.sentiment === 'positive') {
             setStats(prev => ({ ...prev, likes: prev.likes + 1 }));
          }
        }, index * 800 + Math.random() * 500);
        
        // timerId is a number in browser environment
        timeoutsRef.current.push(timerId as unknown as number);
      });
    }
  };

  // --- Audio Handling ---
  
  const handleSpeechResult = useCallback(async (text: string) => {
    // Strictly block processing if not live
    if (processingRef.current || !isLiveRef.current) return;
    processStreamerInput(text);
  }, [scenario, positivity]);

  const { error: micError } = useSpeechRecognition({
    onResult: handleSpeechResult,
    isListening: status === StreamStatus.LIVE,
  });

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !isLiveRef.current) return;
    
    // Add streamer comment directly to chat
    addComment({
        username: "主播",
        content: inputText,
        isStreamer: true,
        avatar: "https://picsum.photos/100/100",
        color: "text-pink-400"
    });

    processStreamerInput(inputText);
    setInputText("");
  };

  // --- Effects ---

  // Keep Alive Loop
  useEffect(() => {
    if (status !== StreamStatus.LIVE) return;

    const loop = setInterval(() => {
      // Synchronous check inside the interval
      if (!isLiveRef.current) return;

      const now = Date.now();
      const timeSinceLastComment = now - lastCommentTimeRef.current;
      const timeSinceLastSpoken = now - lastSpokenTimeRef.current;
      
      // Inject mock comment if quiet
      if (timeSinceLastComment > 2500) {
        const isSilent = timeSinceLastSpoken > 6000;
        const mock = getMockComment(scenario, isSilent, "temp");
        
        addComment({
           username: mock.username,
           content: mock.content,
           color: getColorForSentiment(mock.sentiment),
           isGift: false
        });
      }

      // Passive stats
      setStats(prev => ({
          ...prev,
          viewers: Math.max(0, prev.viewers + Math.floor(Math.random() * 5) - 2),
          likes: prev.likes + (Math.random() > 0.5 ? 1 : 0)
      }));
      if (Math.random() > 0.9) setHeartTrigger(prev => prev + 1);

    }, 1000);

    return () => clearInterval(loop);
  }, [status, scenario]);

  // Camera Setup
  useEffect(() => {
    let stream: MediaStream | null = null;

    const startCamera = async () => {
      try {
        // Removed width/height constraints which often cause "OverconstrainedError" 
        // or black screens on mobile/Netlify deployments when strict resolution isn't matched.
        stream = await navigator.mediaDevices.getUserMedia({ 
            video: { 
                facingMode: 'user' 
            }, 
            audio: false 
        });
        
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          // IMPORTANT: Explicitly play() when metadata is loaded to avoid frozen frames
          videoRef.current.onloadedmetadata = () => {
             videoRef.current?.play().catch(e => console.error("Video play failed", e));
          };
          setCameraError(null);
        }
      } catch (err: any) {
        console.error("Camera error:", err);
        setCameraError("无法访问摄像头，请检查浏览器权限。");
      }
    };
    startCamera();

    return () => {
        // Cleanup stream on unmount
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }
    };
  }, []);

  // --- Handlers ---

  const startStream = () => {
    isLiveRef.current = true; // Set sync flag
    setStatus(StreamStatus.LIVE);
    setStats({ viewers: Math.floor(Math.random() * 200) + 50, likes: 0, diamonds: 0 });
    setComments([{
        id: 'sys-start', username: '系统', avatar: '', content: `正在直播：${scenario}。加油！`, color: 'text-yellow-400'
      }]);
    setTranscript([]);
    setStartTime(Date.now());
    lastSpokenTimeRef.current = Date.now();
    lastCommentTimeRef.current = Date.now();
  };

  const endStream = () => {
    isLiveRef.current = false; // Immediately stop all logic
    
    // Clear all pending comment timeouts to prevent zombie comments on report screen
    timeoutsRef.current.forEach(id => clearTimeout(id));
    timeoutsRef.current = [];

    setEndTime(Date.now());
    setStatus(StreamStatus.REPORT);
  };

  const resetApp = () => {
    setStatus(StreamStatus.IDLE);
    setComments([]);
    setTranscript([]);
    setStats({ viewers: 0, likes: 0, diamonds: 0 });
    setLastSpoken("");
  };

  const downloadReport = () => {
    // BOM for Excel UTF-8 compatibility
    const bom = '\uFEFF'; 
    const headers = "时间,角色,用户,内容\n";
    
    const rows = transcript.map(t => {
      // Escape quotes in content for CSV validity
      const safeContent = t.content.replace(/"/g, '""'); 
      const safeUsername = (t.username || t.role).replace(/"/g, '""');
      return `${t.timestamp},${t.role},"${safeUsername}","${safeContent}"`;
    }).join('\n');

    const reportSummary = `\n\n统计信息\n直播时长,${formatTime(endTime - startTime)}\n获赞数,${stats.likes}\n收获钻石,${stats.diamonds}\n场景,${scenario}`;

    const csvContent = bom + headers + rows + reportSummary;
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `training-report-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- Render ---

  return (
    <div className="relative w-full h-full bg-slate-900 overflow-hidden font-sans">
      
      {/* --- Background --- */}
      {cameraError ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-900 z-0">
            <div className="text-4xl mb-4">📷</div>
            <p className="text-gray-400 text-sm mb-4">{cameraError}</p>
            <button 
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-pink-600 rounded-full text-white text-xs font-bold"
            >
              重试相机
            </button>
        </div>
      ) : (
        <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="absolute top-0 left-0 w-full h-full object-cover z-0 transform scale-x-[-1]" 
        />
      )}
      
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/70 pointer-events-none z-0" />
      <FloatingHearts trigger={heartTrigger} />

      {/* --- LIVE UI --- */}
      {status === StreamStatus.LIVE && (
          <>
            {/* Top Bar */}
            <div className="absolute top-0 left-0 w-full p-4 pt-12 z-20 flex justify-between items-start animate-fade-in-down">
                <div className="flex items-center bg-black/40 backdrop-blur-md rounded-full p-1 pr-4 border border-white/10">
                <div className="w-9 h-9 rounded-full border-2 border-pink-500 overflow-hidden mr-2">
                    <img src="https://picsum.photos/100/100" alt="Streamer" className="w-full h-full object-cover" />
                </div>
                <div className="flex flex-col">
                    <span className="text-xs font-bold text-white leading-tight">直播训练生</span>
                    <span className="text-[10px] text-gray-300 leading-tight">{stats.likes} 本场点赞</span>
                </div>
                <div className="ml-3 bg-pink-500 text-white text-[10px] font-bold px-2 py-1 rounded-full">LIVE</div>
                </div>

                <div className="flex gap-2">
                {/* Subtitle Toggle */}
                <button 
                    onClick={() => setShowSubtitles(!showSubtitles)}
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm backdrop-blur-md border border-white/20 ${showSubtitles ? 'bg-blue-600' : 'bg-black/30'}`}>
                    📝
                </button>
                {/* Settings Toggle */}
                <button 
                    onClick={() => setShowSettings(!showSettings)}
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm backdrop-blur-md border border-white/20 ${showSettings ? 'bg-pink-600' : 'bg-black/30'}`}>
                    ⚙️
                </button>
                
                <div className="flex flex-col items-end">
                    <div className="flex items-center -space-x-2 mb-1">
                        {[1,2,3].map(i => (
                            <img key={i} src={`https://picsum.photos/40/40?random=${i+10}`} className="w-8 h-8 rounded-full border border-black" />
                        ))}
                    </div>
                    <span className="bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded text-xs text-gray-200">
                    {stats.viewers} 观众
                    </span>
                </div>
                <button 
                    onClick={endStream}
                    className="w-8 h-8 bg-red-600/80 backdrop-blur-md rounded-full flex items-center justify-center text-white text-lg font-bold shadow-lg">
                    ×
                </button>
                </div>
            </div>

            {/* Real-time Settings Panel */}
            {showSettings && (
                <div className="absolute top-28 right-4 z-40 bg-black/80 backdrop-blur-md p-4 rounded-xl border border-white/10 w-48 animate-fade-in">
                    <div className="text-xs text-gray-400 mb-2 font-bold">观众氛围控制</div>
                    <input 
                        type="range" 
                        min="0" 
                        max="100" 
                        value={positivity} 
                        onChange={(e) => setPositivity(parseInt(e.target.value))}
                        className="w-full h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-pink-500"
                    />
                    <div className="flex justify-between text-[10px] text-gray-400 mt-1">
                        <span>黑粉</span>
                        <span className="text-white font-bold">{positivity}%</span>
                        <span>真爱粉</span>
                    </div>
                </div>
            )}

            {/* Stats Area */}
            <div className="absolute top-28 left-4 z-20 space-y-1">
                <div className="text-yellow-400 text-xs font-bold shadow-black drop-shadow-md">
                    💎 钻石: {stats.diamonds}
                </div>
                <div className="text-white/80 text-[10px] bg-black/30 px-2 py-0.5 rounded backdrop-blur-sm inline-block">
                    模式: {scenario}
                </div>
            </div>
            
            {/* Subtitles (Conditional) */}
            {showSubtitles && lastSpoken && (
                <div className="absolute top-[45%] w-full px-8 text-center z-10 pointer-events-none opacity-80">
                    <span className="bg-black/40 text-white/90 text-sm px-3 py-1 rounded-full backdrop-blur-sm transition-all duration-300">
                        {lastSpoken}
                    </span>
                </div>
            )}

            {/* Chat Area */}
            <DanmakuArea comments={comments} />

            {/* Bottom Controls (Input) */}
            <div className="absolute bottom-0 left-0 w-full p-4 pb-8 z-30 bg-gradient-to-t from-black via-black/80 to-transparent flex flex-col gap-3">
                <form onSubmit={handleManualSubmit} className="flex items-center gap-3 w-full">
                    <input
                        type="text"
                        value={inputText}
                        onChange={(e) => setInputText(e.target.value)}
                        placeholder="跟观众聊聊..."
                        className="flex-1 bg-white/10 backdrop-blur-md h-10 rounded-full px-4 text-white text-sm border border-white/10 focus:outline-none focus:border-pink-500 placeholder-gray-400"
                    />
                    <button type="button" className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-xl active:scale-95">🎁</button>
                    <button 
                        type="button"
                        onClick={() => setHeartTrigger(prev => prev + 1)}
                        className="w-10 h-10 rounded-full bg-pink-500/80 flex items-center justify-center text-xl active:scale-90 transition-transform cursor-pointer shadow-lg shadow-pink-500/30">
                        ♥
                    </button>
                </form>

                {micError && (
                    <div className="text-red-500 text-xs text-center bg-black/50 p-1 rounded">{micError}</div>
                )}
            </div>
          </>
      )}

      {/* --- REPORT SCREEN --- */}
      {status === StreamStatus.REPORT && (
        <div className="absolute inset-0 z-50 bg-slate-900 flex flex-col items-center p-6 animate-fade-in overflow-y-auto">
            <h2 className="text-2xl font-bold text-white mb-2">训练报告</h2>
            <div className="text-gray-400 text-xs mb-6">{new Date(startTime).toLocaleString()}</div>

            {/* Stats Cards */}
            <div className="grid grid-cols-3 gap-3 w-full max-w-md mb-6">
                <div className="bg-slate-800 p-3 rounded-xl text-center border border-slate-700">
                    <div className="text-xs text-gray-400 mb-1">直播时长</div>
                    <div className="text-xl font-bold text-white">{formatTime(endTime - startTime)}</div>
                </div>
                <div className="bg-slate-800 p-3 rounded-xl text-center border border-slate-700">
                    <div className="text-xs text-gray-400 mb-1">获赞数</div>
                    <div className="text-xl font-bold text-pink-400">{stats.likes}</div>
                </div>
                <div className="bg-slate-800 p-3 rounded-xl text-center border border-slate-700">
                    <div className="text-xs text-gray-400 mb-1">收获钻石</div>
                    <div className="text-xl font-bold text-yellow-400">{stats.diamonds}</div>
                </div>
            </div>

            {/* Transcript */}
            <div className="w-full max-w-md flex-1 bg-slate-800 rounded-xl border border-slate-700 overflow-hidden flex flex-col mb-6">
                <div className="bg-slate-950/50 p-3 border-b border-slate-700 font-bold text-sm text-gray-300">
                    互动逐字稿
                </div>
                <div className="overflow-y-auto flex-1 p-4 space-y-3 h-64 no-scrollbar">
                    {transcript.length === 0 ? (
                         <div className="text-center text-gray-500 text-xs py-10">暂无互动内容</div>
                    ) : (
                        transcript.map((item, idx) => (
                            <div key={idx} className={`flex flex-col ${item.role === 'Streamer' ? 'items-end' : 'items-start'}`}>
                                <div className="flex items-center gap-2 mb-1">
                                    <span className={`text-[10px] px-1.5 py-0.5 rounded ${item.role === 'Streamer' ? 'bg-pink-500/20 text-pink-300' : 'bg-blue-500/20 text-blue-300'}`}>
                                        {item.username || item.role}
                                    </span>
                                    <span className="text-[10px] text-gray-600">{item.timestamp}</span>
                                </div>
                                <div className={`text-sm px-3 py-2 rounded-lg max-w-[90%] ${item.role === 'Streamer' ? 'bg-pink-600 text-white' : 'bg-slate-700 text-gray-200'}`}>
                                    {item.content}
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Actions */}
            <div className="w-full max-w-md flex gap-3">
                <button 
                    onClick={resetApp}
                    className="flex-1 py-3 bg-gray-700 rounded-xl font-bold text-white hover:bg-gray-600 transition-colors">
                    返回首页
                </button>
                <button 
                    onClick={downloadReport}
                    className="flex-1 py-3 bg-gradient-to-r from-pink-600 to-purple-600 rounded-xl font-bold text-white shadow-lg hover:from-pink-500 hover:to-purple-500 transition-all flex items-center justify-center gap-2">
                    <span className="text-xl">📥</span> 下载 Excel 报表
                </button>
            </div>
        </div>
      )}

      {/* --- IDLE SETUP SCREEN --- */}
      {status === StreamStatus.IDLE && (
        <div className="absolute inset-0 z-40 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center p-6 animate-fade-in">
           <h2 className="text-2xl font-bold mb-4 text-white">选择训练场景</h2>
           <div className="grid grid-cols-2 gap-4 w-full max-w-sm mb-6">
              {Object.values(Scenario).map((s) => (
                <button
                  key={s}
                  onClick={() => setScenario(s)}
                  className={`py-4 rounded-xl font-bold text-sm transition-all border-2 ${
                    scenario === s 
                      ? 'bg-pink-600 border-pink-400 text-white shadow-lg scale-105' 
                      : 'bg-gray-800/80 border-transparent text-gray-300 hover:bg-gray-700'
                  }`}
                >
                  {s}
                </button>
              ))}
           </div>
           
           <div className="w-full max-w-sm bg-gray-800/50 p-4 rounded-xl mb-8 border border-white/5">
              <div className="flex justify-between text-xs text-gray-300 mb-2">
                 <span>观众积极度</span>
                 <span className={positivity < 30 ? 'text-red-400' : positivity > 70 ? 'text-green-400' : 'text-yellow-400'}>
                    {positivity < 30 ? '魔鬼训练' : positivity > 70 ? '舒适区' : '标准'}
                 </span>
              </div>
              <input 
                type="range" 
                min="0" 
                max="100" 
                value={positivity} 
                onChange={(e) => setPositivity(parseInt(e.target.value))}
                className="w-full h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-pink-500"
              />
              <div className="flex justify-between text-[10px] text-gray-500 mt-1">
                 <span>全是黑粉</span>
                 <span>全是真爱</span>
              </div>
           </div>

           <button
            onClick={startStream}
            className="w-full max-w-sm bg-gradient-to-r from-pink-600 to-purple-600 text-white font-bold py-3.5 rounded-full shadow-lg hover:from-pink-500 hover:to-purple-500 active:scale-95 transition-all flex items-center justify-center gap-2"
           >
             <span>开始直播训练</span>
           </button>
        </div>
      )}

    </div>
  );
};

export default App;