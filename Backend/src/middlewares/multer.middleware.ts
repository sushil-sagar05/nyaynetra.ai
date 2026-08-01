import multer from 'multer';


const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, './public/temp'); 
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const originalExtension = file.originalname.split('.').pop() || '';
    cb(null, `${file.fieldname}-${uniqueSuffix}${originalExtension ? '.' + originalExtension : ''}`); 
  },
});

 

const upload = multer({
  storage: storage,  
  limits: {
    fileSize: 10*1024*1024,  
  },
});

export {upload};
