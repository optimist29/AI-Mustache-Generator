
import React, { useState, useCallback, useRef } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import { UploadIcon, SparklesIcon, HeartIcon, DownloadIcon, TwitterIcon, FacebookIcon, RedditIcon, UsersIcon } from './components/Icons';
import { defaultGeneratedImages } from './components/DefaultImages';

type MustacheStyle = 'Classic' | 'Handlebar' | 'Chevron' | 'Walrus' | 'Pencil' | 'Dali' | 'Fu Manchu' | 'Horseshoe' | 'Toothbrush';

const MUSTACHE_STYLES: MustacheStyle[] = ['Classic', 'Handlebar', 'Chevron', 'Walrus', 'Pencil', 'Dali', 'Fu Manchu', 'Horseshoe', 'Toothbrush'];

const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = error => reject(error);
    });
};

const App: React.FC = () => {
    const [view, setView] = useState<'gallery' | 'generator'>('gallery');
    const [originalImage, setOriginalImage] = useState<File | null>(null);
    const [originalImageUrl, setOriginalImageUrl] = useState<string | null>(null);
    const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [selectedMustache, setSelectedMustache] = useState<MustacheStyle>('Classic');
    const [mustacheCounter, setMustacheCounter] = useState<number>(0);
    const fileInputRef = useRef<HTMLInputElement>(null);


    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file && (file.type === 'image/jpeg' || file.type === 'image/png')) {
            setOriginalImage(file);
            setOriginalImageUrl(URL.createObjectURL(file));
            setGeneratedImageUrl(null);
            setError(null);
        } else {
            setError('Please upload a valid JPG or PNG image.');
            setOriginalImage(null);
            setOriginalImageUrl(null);
        }
    };

    const generateMustache = useCallback(async () => {
        if (!originalImage) {
            setError('Please upload an image first.');
            return;
        }

        setIsLoading(true);
        setError(null);
        setGeneratedImageUrl(null);

        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
            const base64Data = await fileToBase64(originalImage);
            
            let promptText = `For every clearly visible face in this photo, add a realistic ${selectedMustache.toLowerCase()} mustache. Make it look natural and stylish.`;
            if (selectedMustache === 'Toothbrush') {
                promptText = "For every clearly visible face in this photo, add a small, thick, rectangular toothbrush mustache right under the nose, in the classic style of Charlie Chaplin. Make it look natural and stylish.";
            }

            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash-image',
                contents: {
                    parts: [
                        {
                            inlineData: {
                                data: base64Data,
                                mimeType: originalImage.type,
                            },
                        },
                        {
                            text: promptText,
                        },
                    ],
                },
                config: {
                    responseModalities: [Modality.IMAGE],
                },
            });

            const candidate = response.candidates?.[0];

            // Handle cases where no valid candidate is returned (e.g., safety blocks)
            if (!candidate || (candidate.finishReason !== 'STOP' && candidate.finishReason !== 'MAX_TOKENS')) {
                 const blockReason = response.promptFeedback?.blockReason;
                 if (blockReason) {
                     throw new Error(`Your image was blocked for safety reasons (${blockReason}). Please try a different one.`);
                 }
                 throw new Error(`Content generation failed unexpectedly (Reason: ${candidate?.finishReason || 'Unknown'}). Please try again.`);
            }
            
            const imagePart = candidate.content?.parts?.find(part => part.inlineData);

            if (imagePart && imagePart.inlineData) {
                const base64ImageBytes: string = imagePart.inlineData.data;
                setGeneratedImageUrl(`data:${imagePart.inlineData.mimeType};base64,${base64ImageBytes}`);
            } else {
                // This is the most likely "no face detected" case
                throw new Error("Couldn't find a clear face to add a mustache to. Please try another photo.");
            }
        } catch (err) {
            console.error(err);
            const errorMessage = (err as Error).message || 'An unknown error occurred.';
            setError(`Oops! ${errorMessage}`);
        } finally {
            setIsLoading(false);
        }
    }, [originalImage, selectedMustache]);

    const handleDownload = () => {
        if (!generatedImageUrl) return;
        const link = document.createElement('a');
        link.href = generatedImageUrl;
        link.download = `my-mustache-${Date.now()}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const getShareLinks = () => {
        const appUrl = window.location.href;
        const shareText = encodeURIComponent(`I just grew an AI-powered mustache for Movember! Try it yourself and support a great cause. #Movember #AIStache`);
        const shareTitle = encodeURIComponent('AI Mustache Generator');

        return {
            twitter: `https://twitter.com/intent/tweet?url=${appUrl}&text=${shareText}`,
            facebook: `https://www.facebook.com/sharer/sharer.php?u=${appUrl}`,
            reddit: `https://www.reddit.com/submit?url=${appUrl}&title=${shareTitle}`,
        };
    };

    const shareLinks = getShareLinks();

    const reset = () => {
        setOriginalImage(null);
        setOriginalImageUrl(null);
        setGeneratedImageUrl(null);
        setError(null);
        setIsLoading(false);
    };

    const handleStartGeneration = () => {
        setMustacheCounter(prev => prev + 1);
        setView('generator');
    };

    const GalleryView = () => (
        <div className="w-full text-center animate-fade-in">
            <h2 className="text-3xl font-bold text-brand-blue mb-2">Find Your Movember Inspiration</h2>
            <p className="text-gray-600 mb-8">Here are some styles our AI can generate. Which one will you rock?</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 mb-10">
                {Object.entries(defaultGeneratedImages).map(([style, src]) => (
                    <div key={style} className="group">
                        <img src={src} alt={`${style} mustache style`} className="rounded-xl shadow-md group-hover:shadow-lg transition-all transform group-hover:scale-105 duration-300" />
                        <p className="mt-2 font-bold text-gray-800">{style}</p>
                    </div>
                ))}
            </div>
            <button 
                onClick={handleStartGeneration} 
                className="w-full sm:w-auto inline-flex items-center justify-center gap-3 bg-brand-yellow text-brand-blue font-bold px-8 py-4 rounded-xl shadow-lg hover:bg-yellow-400 transition-transform transform hover:scale-105"
            >
                <SparklesIcon className="h-6 w-6" />
                Create Your Own 'Stache
            </button>
        </div>
    );

    const GeneratorView = () => (
         <div className="animate-fade-in w-full">
            {!originalImageUrl ? (
                <div className="flex flex-col items-center justify-center text-center w-full h-full">
                     <div
                        onClick={() => fileInputRef.current?.click()}
                        className="cursor-pointer group"
                        role="button"
                        aria-label="Upload your photo"
                     >
                         <div className="p-10 border-4 border-dashed border-gray-300 group-hover:border-brand-blue group-hover:bg-blue-50 rounded-2xl transition-all duration-300">
                            <UploadIcon className="h-20 w-20 mx-auto text-gray-400 group-hover:text-brand-blue transition-colors" />
                            <h2 className="mt-4 text-xl font-bold text-gray-700">Upload Your Photo</h2>
                            <p className="text-gray-500">Click here to select a JPG or PNG file</p>
                         </div>
                    </div>
                    <input ref={fileInputRef} id="file-upload" type="file" accept="image/jpeg, image/png" onChange={handleFileChange} className="hidden" />
                    <button onClick={() => setView('gallery')} className="mt-6 text-gray-600 font-semibold px-6 py-3 rounded-xl hover:bg-gray-100 transition-colors">
                        &larr; Back to Gallery
                    </button>
                </div>
            ) : (
                <div className="w-full">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                         <div className="text-center">
                             <h3 className="text-xl font-bold mb-2">Original</h3>
                             <img src={originalImageUrl} alt="Original upload" className="rounded-xl shadow-md w-full h-auto object-contain max-h-96" />
                         </div>
                         <div className="text-center">
                             <h3 className="text-xl font-bold mb-2">Stached!</h3>
                             <div className="w-full aspect-square bg-gray-100 rounded-xl shadow-inner flex items-center justify-center relative overflow-hidden">
                                 {isLoading && (
                                     <div className="absolute inset-0 bg-white/80 flex flex-col items-center justify-center z-10">
                                         <div className="loader ease-linear rounded-full border-4 border-t-4 border-gray-200 h-12 w-12 mb-4"></div>
                                         <style>{`.loader{border-top-color:#004A7F; animation:spinner 1.5s linear infinite;}@keyframes spinner{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}`}</style>
                                         <p className="text-brand-blue font-semibold">Growing mustache...</p>
                                     </div>
                                 )}
                                 {generatedImageUrl ? (
                                    <img src={generatedImageUrl} alt="Generated with mustache" className="rounded-xl shadow-md w-full h-full object-contain" />
                                 ) : (
                                     <div className="text-gray-400 p-4">
                                        <SparklesIcon className="h-16 w-16 mx-auto mb-2" />
                                        Your masterpiece will appear here.
                                     </div>
                                 )}
                             </div>
                             {generatedImageUrl && (
                                <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                                    <h4 className="text-md font-bold text-gray-700 mb-3">Share Your Masterpiece!</h4>
                                    <div className="flex justify-center items-center gap-3">
                                        <button onClick={handleDownload} title="Download Image" className="p-3 rounded-full bg-gray-200 text-gray-700 hover:bg-brand-blue hover:text-white transition-all transform hover:scale-110">
                                            <DownloadIcon className="h-6 w-6" />
                                        </button>
                                        <a href={shareLinks.twitter} target="_blank" rel="noopener noreferrer" title="Share on Twitter" className="p-3 rounded-full bg-gray-200 text-gray-700 hover:bg-[#1DA1F2] hover:text-white transition-all transform hover:scale-110">
                                            <TwitterIcon className="h-6 w-6" />
                                        </a>
                                        <a href={shareLinks.facebook} target="_blank" rel="noopener noreferrer" title="Share on Facebook" className="p-3 rounded-full bg-gray-200 text-gray-700 hover:bg-[#1877F2] hover:text-white transition-all transform hover:scale-110">
                                            <FacebookIcon className="h-6 w-6" />
                                        </a>
                                        <a href={shareLinks.reddit} target="_blank" rel="noopener noreferrer" title="Share on Reddit" className="p-3 rounded-full bg-gray-200 text-gray-700 hover:bg-[#FF4500] hover:text-white transition-all transform hover:scale-110">
                                            <RedditIcon className="h-6 w-6" />
                                        </a>
                                    </div>
                                </div>
                             )}
                         </div>
                    </div>

                    <div className="mt-8">
                        <label htmlFor="mustache-style" className="block text-lg font-bold text-center mb-3">Choose Your Stache Style</label>
                        <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
                            {MUSTACHE_STYLES.map(style => (
                                <button
                                    key={style}
                                    onClick={() => setSelectedMustache(style)}
                                    className={`px-4 py-2 text-sm sm:text-base font-semibold rounded-full border-2 transition-all duration-200 ${selectedMustache === style ? 'bg-brand-blue text-white border-brand-blue' : 'bg-white text-brand-blue border-gray-300 hover:border-brand-blue'}`}
                                >
                                    {style}
                                </button>
                            ))}
                        </div>
                    </div>
                    
                    <div className="mt-8 flex flex-col sm:flex-row justify-center items-center gap-4">
                        <button onClick={generateMustache} disabled={isLoading} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-brand-yellow text-brand-blue font-bold px-8 py-4 rounded-xl shadow-md hover:bg-yellow-400 transition-transform transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100">
                            <SparklesIcon className="h-6 w-6" />
                            {isLoading ? 'Generating...' : 'Stache Me!'}
                        </button>
                         <button onClick={reset} className="w-full sm:w-auto text-gray-600 font-semibold px-6 py-3 rounded-xl hover:bg-gray-100 transition-colors">
                            Use Another Photo
                        </button>
                    </div>
                </div>
            )}
             {error && <p className="text-red-500 mt-4 text-center">{error}</p>}
        </div>
    );

    return (
        <div className="min-h-screen bg-brand-light font-sans text-gray-800 flex flex-col items-center p-4 sm:p-6 md:p-8">
            <style>{`
                @keyframes fade-in {
                    from { opacity: 0; transform: translateY(-10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .animate-fade-in { animation: fade-in 0.5s ease-out forwards; }
            `}</style>
            <header className="w-full max-w-4xl text-center mb-6">
                <h1 className="text-4xl sm:text-5xl md:text-6xl font-black text-brand-blue tracking-tighter flex justify-center items-center">
                    <span role="img" aria-label="Nerd face emoji" className="mr-3">🤓</span>
                    AI Mustache Generator
                </h1>
                <p className="text-lg text-gray-600 mt-2 font-medium">For <span className="font-bold text-brand-blue">Movember</span></p>
            </header>

            <div className="w-full max-w-4xl text-center mb-8 bg-blue-100/50 border border-blue-200 rounded-xl p-3 flex items-center justify-center gap-3">
                <UsersIcon className="h-6 w-6 text-brand-blue" />
                <p className="font-bold text-brand-blue">
                    Join <span className="text-xl">{mustacheCounter.toLocaleString()}</span>+ supporters who have grown their AI 'stache!
                </p>
            </div>

            <main className="w-full max-w-4xl flex-grow flex flex-col items-center bg-white rounded-2xl shadow-lg p-6 md:p-10 border border-gray-200">
                {view === 'gallery' ? <GalleryView /> : <GeneratorView />}
            </main>

            <footer className="w-full max-w-4xl text-center mt-10 p-6 bg-brand-blue rounded-2xl shadow-lg text-white">
                <HeartIcon className="h-10 w-10 mx-auto text-brand-yellow mb-3" />
                <h3 className="text-2xl font-bold">Support a Great Cause!</h3>
                <p className="mt-2 mb-4 max-w-2xl mx-auto">This app was built for fun and to support Movember, an amazing charity tackling men's health on a global scale. Please consider donating to help make a difference.</p>
                <a 
                    href="https://movember.com/m/rpraveen?mc=6" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="inline-block bg-brand-yellow text-brand-blue font-bold px-8 py-3 rounded-xl shadow-md hover:bg-yellow-400 transition-transform transform hover:scale-105"
                >
                    Donate to Movember
                </a>
                <p className="text-xs text-blue-200 mt-6">
                    Built by <a href="https://praveen.aiapphub.dev/" target="_blank" rel="noopener noreferrer" className="font-bold underline hover:text-brand-yellow">Praveen</a> using Google AI Studio and deployed using Google Cloud Run.
                </p>
            </footer>
        </div>
    );
};

export default App;
