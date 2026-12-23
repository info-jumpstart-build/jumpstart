using Microsoft.AspNetCore.Mvc;
using RazorLight;
using System;
using System.Collections.Generic;
using System.Formats.Tar;
using System.IO;
using System.Threading.Tasks;

namespace jumpstart {


   


    public class Generator
    {   
        
        private readonly RazorLightEngine razorEngine;
        
    
        private Dictionary<Type, List<TemplateDef>> templates = new();

        public delegate void FileWrittenEventHandler(string outputFolder, string outputFile);
        
        public event FileWrittenEventHandler OnFileWriteEvent;

        protected MetaModel metaModel = null;

        protected virtual void FireFileWriteEvent(string outputFolder, string outputFile)
        {
            OnFileWriteEvent?.Invoke(outputFolder, outputFile);
        }
        public Generator(MetaModel metaModel)
        {
            
            this.metaModel = metaModel;
            OnFileWriteEvent += metaModel.build.AddToOutputFolderMap;
            metaModel.SortMetaObjectsByReference();

            razorEngine = new RazorLightEngineBuilder()
                .UseEmbeddedResourcesProject(typeof(MetaObject))
                .SetOperatingAssembly(typeof(MetaObject).Assembly)
                .UseMemoryCachingProvider()
                .Build();
        }

        public void AddTemplates( List<TemplateDef> templateDefs )
        {
            foreach( TemplateDef td in templateDefs )
            {
                if (!templates.ContainsKey(td.templateType))
                {
                    templates[td.templateType] = new List<TemplateDef>();
                }

                templates[td.templateType].Add(td);
            }
        }

        

        public async Task Generate()
        {
            await GenerateApp();
            await GenerateSchemas();
            await GenerateObjects();
            await GenerateBuild();
        }

       public async Task GenerateApp()
        {
            await GenTemplates<MetaModel>(metaModel);
            
        }


        public async Task  GenerateSchemas()
        {

            foreach (MetaSchema metaSchema in metaModel.Schemas.Values)
            {
                await GenTemplates<MetaSchema>( metaSchema);
            }
            
        }        

        public async Task GenerateObjects()
        {
            foreach (MetaObject metaObject in metaModel.Objects)
            {
                await GenTemplates<MetaObject>(metaObject);
            }
            
        }


        public async Task GenerateBuild()
        {
            if (templates.ContainsKey(metaModel.build.GetType()))
            {
                List<TemplateDef> templateList =  templates[metaModel.build.GetType()];
                foreach( TemplateDef td in templateList)
                {
                    metaModel.build.SetOutputFolder( td.outputFolder );
                    await GenCode<MetaBuild>( metaModel.build, td);
                }
            }
        }
        

        protected async Task GenTemplates<T>( T model) where T : MetaBaseElement
        {
            if (templates.ContainsKey(model.GetType()))
                {
                List<TemplateDef> templateList =  templates[model.GetType()];
                

                foreach( TemplateDef td in templateList)
                {
                    if (td.templateFile.Contains(".cshtml"))
                    {
                        await GenCode<T>( model, td);
                    }
                    else
                    {
                        CopyFile(td);
                    }
                }
            }
        }

    

        protected async Task GenCode<T>(T model, TemplateDef td) where T : MetaBaseElement
        {
            if (model == null)
            {
                throw new Exception("Model is null.");
            }

            if (td == null)
            {
                throw new Exception("Template Definition is null.");
            }

            string templatePath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "templates", td.templateFile);


            if (!File.Exists(templatePath))
            {
                throw new FileNotFoundException($"Template not found: {templatePath}");
            }

            

            string template = File.ReadAllText(templatePath);

            string templateFile = Path.GetFileName(td.templateFile);
            string targetFile = templateFile.Replace("template", model.FileName).Replace(".cshtml", "");
            string outputPath = Path.Combine(td.outputFolder, targetFile);

            Console.WriteLine("Processing " + outputPath);



            if (string.IsNullOrEmpty(template))
            {
                throw new Exception($"Template content is null or empty. Cannot read template {templatePath}");
            }

            string generatedCode;
            try
            {
                generatedCode = await razorEngine.CompileRenderStringAsync<T>(td.templateFile, template, model);
            }
            catch (RazorLight.Generation.TemplateGenerationException ex)
            {
                throw new Exception($"TemplateGenerationException: Error compiling template {td.templateFile}: {ex.Message} {ex.Diagnostics}", ex);
            }
            catch (Exception ex)
            {
                throw new Exception($"{ex.GetType().Name}: Error compiling template {td.templateFile}: {ex.Message}", ex);
            }

            if (generatedCode.Length > 0)
            {
                generatedCode = generatedCode.Replace("&#xD;", "\r");
                generatedCode = generatedCode.Replace("&#xA;", "\n");
                generatedCode = generatedCode.Replace("&#x9;", "\t");
                generatedCode = generatedCode.Replace("&lt;", "<");
                generatedCode = generatedCode.Replace("&gt;", ">");
                generatedCode = generatedCode.Replace("&quot;", "\"");
                generatedCode = generatedCode.Replace("&apos;", "'");
                generatedCode = generatedCode.Replace("&amp;", "&");
                generatedCode = generatedCode.Replace("&copy;", "©");
                generatedCode = generatedCode.Replace("&reg;", "®");
                generatedCode = generatedCode.Replace("&trade;", "™");
                generatedCode = generatedCode.Replace("&euro;", "€");
                generatedCode = generatedCode.Replace("&pound;", "£");
                generatedCode = generatedCode.Replace("&yen;", "¥");
                generatedCode = generatedCode.Replace("&dollar;", "$"); 
                generatedCode = generatedCode.Replace("&nbsp;", " ");
                generatedCode = generatedCode.Replace("&mdash;", "—");
                generatedCode = generatedCode.Replace("&ndash;", "–");
                generatedCode = generatedCode.Replace("&hellip;", "…");
                generatedCode = generatedCode.Replace("&copy;", "©");
                generatedCode = generatedCode.Replace("&reg;", "®");    
                generatedCode = generatedCode.Replace("&trade;", "™");
                generatedCode = generatedCode.Replace("&at;", "@");
                generatedCode = generatedCode.Replace("&#x27;", "'");

                generatedCode = NormalizeScriptLineEndings(outputPath, generatedCode);

                if (!Directory.Exists(td.outputFolder))
                {
                    Directory.CreateDirectory(td.outputFolder);
                }

                if (!File.Exists(outputPath) || td.force)
                {
                    File.WriteAllText(outputPath, generatedCode);
                }

                FireFileWriteEvent(td.outputFolder, outputPath);
            }
        }

        /// <summary>
        /// Shell scripts must have LF line endings (bash rejects "\r") and cmd
        /// scripts should have CRLF, whatever the template's own line endings are
        /// -- which depend on how git checked the templates out (core.autocrlf).
        /// Other files are written as the template has them.
        /// </summary>
        protected static string NormalizeScriptLineEndings(string outputPath, string content)
        {
            string ext = Path.GetExtension(outputPath).ToLowerInvariant();
            if (ext != ".sh" && ext != ".cmd" && ext != ".bat")
                return content;

            string lf = content.Replace("\r\n", "\n");
            return ext == ".sh" ? lf : lf.Replace("\n", "\r\n");
        }

        protected void CopyFile(TemplateDef td)
        {
            string sourceFilePath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "templates", td.templateFile);
            string destinationFilePath = Path.Combine(td.outputFolder, Path.GetFileName(td.templateFile));

            try
            {

                if (!Directory.Exists(td.outputFolder))
                {
                    Directory.CreateDirectory(td.outputFolder);
                }

                if (!File.Exists(destinationFilePath) || td.force)
                    {
                        File.Copy(sourceFilePath, destinationFilePath, td.force);                        
                        FireFileWriteEvent(td.outputFolder, destinationFilePath);
                    }
                
            }
            catch (IOException ex)
            {
                Console.WriteLine($"I/O error: {ex.Message}");
            }
            catch (UnauthorizedAccessException ex)
            {
                Console.WriteLine($"Permission error: {ex.Message}");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Unexpected error: {ex.Message}");
            }
        }


        
    }
}
