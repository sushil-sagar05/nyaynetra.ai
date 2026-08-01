'use client'
import { useUser } from '../../../context/UserContext'; 
import { useCallback, useEffect, useState } from 'react';
import photo from '../../../../public/Upload-pana.png';
import Image from 'next/image';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { useDropzone } from 'react-dropzone';
import { Input } from '@/components/ui/input';
import { Loader2, Upload, X, FileText,ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useForm } from "react-hook-form"
import { toast } from 'sonner';
import { useRouter } from "next/navigation"
import traditionals from '../../../../public/Questions-rafiki.png'
import New from '../../../../public/Mention-bro.png'
import api from '@/lib/api';
import { AxiosError } from 'axios';
import guestApi from '@/lib/guestapi';

interface UploadFormData {
  file: FileList;
  public: boolean;
}

interface ErrorResponse {
  message: string;
}

const ClientComponent = () => {
  const { user } = useUser();  
  const [isClient, setIsClient] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { handleSubmit } = useForm<UploadFormData>();
  const router = useRouter();

  useEffect(() => {
    setIsClient(true); 
  }, []);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles && acceptedFiles.length > 0) {
      setSelectedFile(acceptedFiles[0]);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    accept: {
      "image/*": [".png", ".gif", ".jpeg", ".jpg"],
      "application/pdf": [".pdf"],
      "application/msword": [".doc", ".docx"],
    },
  });

  if (!isClient) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    ); 
  }

  const onSubmit = async () => {
    if (!selectedFile) {
      toast.error('Please select a file to upload.');
      return;
    }
    
    setIsSubmitting(true);
    const formData = new FormData();
    formData.append('document', selectedFile);
    
    try {
      const route = user ? '/document/upload' : '/guest/document/guest/upload';
      const apiInstance = user ? api : guestApi;
      const response = await apiInstance.post(route, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
    
      const { _id } = response.data.data;
      if (response.status === 200) {
        router.push(`/analysis/${_id}`);
        toast.success(response.data.message);
      }
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      const errorMessage = axiosError.response?.data.message;
      toast.error(errorMessage || 'Upload failed');
    } finally {
      setIsSubmitting(false);
      setSelectedFile(null);
    }
  };

  return (
    <main className='min-h-screen w-full bg-gray-50 dark:bg-gray-900'>
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start mb-16">
  {/* LEFT SIDE */}
  <div className="space-y-8">
    <div>
      <h2 className="text-4xl font-bold text-gray-900 dark:text-white leading-tight">
        Upload your legal document in
        <span className="block bg-gradient-to-r from-orange-500 to-red-500 bg-clip-text text-transparent">
          seconds.
        </span>
      </h2>

      <p className="mt-4 text-lg text-gray-600 dark:text-gray-300 max-w-lg">
        Upload contracts, agreements, policies, or any legal document and let
        our AI instantly summarize, detect risks, and answer your questions.
      </p>
    </div>

    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
          📄
        </div>
        <div>
          <h4 className="font-semibold text-gray-900 dark:text-white">
            Multiple Formats
          </h4>
          <p className="text-sm text-gray-500">
            PDF, DOC, DOCX, PNG & JPG
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
          🔒
        </div>
        <div>
          <h4 className="font-semibold text-gray-900 dark:text-white">
            Secure Upload
          </h4>
          <p className="text-sm text-gray-500">
            Your files remain private and encrypted.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
          ⚡
        </div>
        <div>
          <h4 className="font-semibold text-gray-900 dark:text-white">
            AI Analysis
          </h4>
          <p className="text-sm text-gray-500">
            Get insights in under a minute.
          </p>
        </div>
      </div>
    </div>

    {!user && (
      <div className="rounded-2xl border border-orange-200 bg-orange-50 dark:bg-orange-900/20 p-5">
        <h4 className="font-semibold text-orange-700 dark:text-orange-300">
          Uploading as Guest
        </h4>

        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
          Create a free account to save reports, chat with documents, and unlock
          unlimited uploads.
        </p>

        <Button
          onClick={() => router.push("/register")}
          className="mt-4 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600"
        >
          Create Free Account
        </Button>
        <a href="#comparisons" className="mt-4 text-blue-600 dark:text-blue-400 underline ml-2">See comparison between guest and registered user</a>
      </div>
    )}
  </div>

  {/* RIGHT SIDE */}
  <div>
    <form onSubmit={handleSubmit(onSubmit)}>
      <Card className="rounded-3xl border shadow-xl bg-white dark:bg-zinc-900">
        <CardContent className="p-8 ">
          <div
            {...getRootProps()}
            className={`rounded-2xl border-2 border-dashed transition-all duration-300 cursor-pointer py-16 px-8 text-center ${
              isDragActive
                ? "border-orange-500 bg-orange-50 dark:bg-orange-900/20"
                : "border-gray-300 hover:border-orange-400 hover:bg-orange-50/40 dark:border-zinc-700 dark:hover:bg-zinc-800"
            }`}
          >
            <Input {...getInputProps()} className="hidden" />

            <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-900/30">
              <Upload className="h-10 w-10 text-orange-500" />
            </div>

            {selectedFile ? (
              <div className="rounded-xl border border-green-200 bg-green-50 dark:bg-green-900/20 p-4">
                <div className="flex items-center gap-3">
                  <FileText className="h-6 w-6 text-green-600" />

                  <div className="flex-1 overflow-hidden">
                    <p className="truncate font-semibold text-green-700 dark:text-green-300">
                      {selectedFile.name}
                    </p>
                    <p className="text-sm text-green-600">
                      Ready for analysis
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                    }}
                  >
                    <X className="h-5 w-5 text-red-500 hover:text-red-700" />
                  </button>
                </div>
              </div>
            ) : (
              <>
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white">
                  Drag & Drop your document
                </h3>

                <p className="mt-2 text-gray-500">
                  or <span className="text-orange-500 font-semibold">browse files</span>
                </p>

                <p className="mt-6 text-sm text-gray-400">
                  Maximum size 10MB • PDF • DOC • DOCX • PNG • JPG
                </p>
              </>
            )}
          </div>

          <Button
            type="submit"
            disabled={!selectedFile || isSubmitting}
            className="mt-8 w-full h-12 rounded-xl bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-base cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                Upload & Analyze
                <ArrowRight className="ml-2 h-5 w-5" />
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </form>
  </div>
</div>
        {!user && (
          <div id="comparisons" className="mt-20">
            <div className="text-center mb-12">
              <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-4">
                Guest vs Registered User
              </h2>
              <p className="text-lg text-gray-600 dark:text-gray-300">
                See what you unlock with a free account
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-6xl mx-auto">
              <Card className="relative overflow-hidden border-2 border-orange-200 bg-gradient-to-br from-orange-50 to-red-50 dark:from-orange-950/20 dark:to-red-950/20">
                <div className="absolute top-4 right-4">
                  <span className="px-3 py-1 bg-orange-500 text-white text-xs font-bold rounded-full">
                    LIMITED
                  </span>
                </div>
                
                <CardHeader className="text-center">
                  <CardTitle className="text-2xl font-bold text-orange-600">
                    Guest User
                  </CardTitle>
                </CardHeader>
                
                <CardContent className="space-y-6">
                  <div className="flex justify-center">
                    <Image
                      className="h-40 w-auto rounded-xl object-contain"
                      src={traditionals}
                      alt="Guest Features"
                      width={200}
                      height={160}
                    />
                  </div>
                  
                  <div className="space-y-3">
                    <div className="flex items-start gap-3 p-3 bg-orange-50 dark:bg-orange-950/20 rounded-lg">
                      <span className="text-orange-500 mt-1 text-lg">•</span>
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        Basic AI analysis with limited features
                      </span>
                    </div>
                    <div className="flex items-start gap-3 p-3 bg-orange-50 dark:bg-orange-950/20 rounded-lg">
                      <span className="text-orange-500 mt-1 text-lg">•</span>
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        Cannot save or track document analysis
                      </span>
                    </div>
                    <div className="flex items-start gap-3 p-3 bg-orange-50 dark:bg-orange-950/20 rounded-lg">
                      <span className="text-orange-500 mt-1 text-lg">•</span>
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        Limited daily uploads and processing
                      </span>
                    </div>
                  </div>
                </CardContent>
                
                <CardFooter>
                  <Button
                    onClick={() => router.push('/register')}
                    className='w-full bg-gradient-to-r from-purple-600 to-blue-500 hover:from-purple-700 hover:to-blue-600'
                  >
                    Upgrade to Full Access
                  </Button>
                </CardFooter>
              </Card>
              <Card className="relative overflow-hidden border-2 border-purple-200 bg-gradient-to-br from-purple-50 to-blue-50 dark:from-purple-950/20 dark:to-blue-950/20">
                <div className="absolute top-4 right-4">
                  <span className="px-3 py-1 bg-gradient-to-r from-purple-500 to-blue-500 text-white text-xs font-bold rounded-full">
                    PREMIUM
                  </span>
                </div>
                
                <CardHeader className="text-center">
                  <CardTitle className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-blue-500 bg-clip-text text-transparent">
                    Registered User
                  </CardTitle>
                </CardHeader>
                
                <CardContent className="space-y-6">
                  <div className="flex justify-center">
                    <Image
                      className="h-40 w-auto rounded-xl object-contain"
                      src={New}
                      alt="Premium Features"
                      width={200}
                      height={160}
                    />
                  </div>
                  
                  <div className="space-y-3">
                    <div className="flex items-start gap-3 p-3 bg-green-50 dark:bg-green-950/20 rounded-lg">
                      <div className="w-5 h-5 bg-green-500 rounded-full flex items-center justify-center mt-0.5 flex-shrink-0">
                        <span className="text-white text-xs">✓</span>
                      </div>
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        <strong>Advanced AI:</strong> Personalized, in-depth legal analysis
                      </span>
                    </div>
                    <div className="flex items-start gap-3 p-3 bg-green-50 dark:bg-green-950/20 rounded-lg">
                      <div className="w-5 h-5 bg-green-500 rounded-full flex items-center justify-center mt-0.5 flex-shrink-0">
                        <span className="text-white text-xs">✓</span>
                      </div>
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        <strong>Save & Track:</strong> Access all past document analyses
                      </span>
                    </div>
                    <div className="flex items-start gap-3 p-3 bg-green-50 dark:bg-green-950/20 rounded-lg">
                      <div className="w-5 h-5 bg-green-500 rounded-full flex items-center justify-center mt-0.5 flex-shrink-0">
                        <span className="text-white text-xs">✓</span>
                      </div>
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        <strong>Unlimited:</strong> No restrictions on uploads or features
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </main>
  );
};

export default ClientComponent;
