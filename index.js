const express = require('express')
//const ffmpeg = require('fluent-ffmpeg')
const S3 = require("@aws-sdk/client-s3");
const S3Presigner = require("@aws-sdk/s3-request-presigner");

//SQS
const SQS = require("@aws-sdk/client-sqs");
const client = new SQS.SQSClient({
  region: "ap-southeast-2",
});
const message = "The video has been uploaded to S3.";
const sqsQueueUrl = "https://sqs.ap-southeast-2.amazonaws.com/901444280953/n10851879-test-queue";




//Default
const app = express ();
app.use(express.static('client'));
app.use(express.json()) // For parsing json

//AWS
const bucketName = 'n10851879-test'
s3Client = new S3.S3Client({ region: 'ap-southeast-2'})

app.post('/upload', async (req,res)=>{
    // Return Upload Presigned URL
    const {filename} = req.body
    //const {filename, contentType} = req.body
    try {
        const command = new S3.PutObjectCommand({
                Bucket: bucketName,
                Key: filename,
                //ContentType: contentType
            });
        const presignedURL = await S3Presigner.getSignedUrl(s3Client, command, {expiresIn: 3600} );
        console.log(presignedURL);
        //console.log("Received:", filename, contentType);
        

        //SQS
        const commandsqs = new SQS.SendMessageCommand({
        QueueUrl: sqsQueueUrl,
        DelaySeconds: 10,
        //MessageBody: message,
        MessageBody: JSON.stringify({
            filename: filename, 
            //contentType: video.type
            //userid
        })
   });
        const response = await client.send(commandsqs);
        console.log("Sending a message", response);
        res.json({url :presignedURL})
    } catch (err) {
        console.log(err);
    }
})


const PORT = 3000
app.listen(PORT, ()=>{
    console.log("Server listening on PORT:", PORT)
})
