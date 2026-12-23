using System.IO;
using System.Globalization;
using CsvHelper;
using Microsoft.AspNetCore.Mvc.ViewFeatures;

namespace jumpstart {


[CsvRecord]
public partial class MetadataRecord {
    public string TABLE_CATALOG {get;set;}
    public string TABLE_SCHEMA {get;set;}
    public string TABLE_NAME {get;set;}
    public string TABLE_LABEL {get;set;}
    public string NAV_MENU {get;set;}
    public string URI {get;set;}
    public string COLUMN_NAME {get;set;}
    public string COLUMN_LABEL {get;set;}
    public string FK_TYPE {get;set;}
    public string FK_TABLE {get;set;}
    public string TEST_DATA_SET {get;set;}
    public string ORDINAL_POSITION {get;set;}
    public string COLUMN_DEFAULT {get;set;}
    public string RWK {get;set;}
    public string IS_NULLABLE {get;set;}
    public string DATA_TYPE {get;set;}
    public string MSSQL_DATA_TYPE {get;set;}
    public string CHARACTER_MAXIMUM_LENGTH {get;set;}
    public string IS_AUDITED {get;set;}
    /*public string CHARACTER_OCTET_LENGTH {get;set;}
    public string NUMERIC_PRECISION {get;set;}
    public string NUMERIC_PRECISION_RADIX {get;set;}
    public string NUMERIC_SCALE {get;set;}
    public string DATETIME_PRECISION {get;set;}
    public string CHARACTER_SET_CATALOG {get;set;}
    public string CHARACTER_SET_SCHEMA {get;set;}
    public string CHARACTER_SET_NAME {get;set;}
    public string COLLATION_CATALOG {get;set;}
    public string COLLATION_SCHEMA {get;set;}
    public string COLLATION_NAME {get;set;}
    public string DOMAIN_CATALOG {get;set;}
    public string DOMAIN_SCHEMA {get;set;}
    public string DOMAIN_NAME {get;set;}*/
}

// CsvHelper 34 by default guesses the separator and silently recovers from bad quoting.
// Our files are always comma-separated, and a malformed one should fail loudly.
internal static class CsvDefaults
{
    public static readonly CsvReaderOptions Strict = new()
    {
        Separator = ',',
        MalformedData = CsvMalformedDataHandling.Throw,
        MissingField = CsvMissingFieldHandling.Throw
    };
}

public class CSVLoader
{

    public virtual void Load(string modelPath, MetaModel metaModel)
    {
        
        // Models may have short rows, so missing trailing fields read as empty.
        var options = CsvDefaults.Strict with { MissingField = CsvMissingFieldHandling.ReturnEmpty };
        using (var csv = CsvReader.FromFile(modelPath, options))
        {
            var records = csv.GetRecords<MetadataRecord>();
            foreach (MetadataRecord mr in records)
            {
                
                // Assuming the fields contain attributes like schema, table, column, etc

                SetNamespace(metaModel, mr.TABLE_CATALOG);
                AddSchema(metaModel, mr);
            }

        }

        
        
    }

  

    protected virtual void SetNamespace(MetaModel metaModel, string tableCatalog)
    {
        if (string.IsNullOrEmpty(metaModel.Namespace))
        {
            metaModel.Namespace = tableCatalog;
        }
    }

    private void AddSchema(MetaModel metaModel, MetadataRecord mr)
    {
        MetaSchema schema=null;

        if (!metaModel.Schemas.TryGetValue(mr.TABLE_SCHEMA, out schema))
        {
            schema = new MetaSchema(mr.TABLE_SCHEMA, metaModel.Namespace);
            metaModel.Schemas[mr.TABLE_SCHEMA] = schema;
        }

        AddObject(metaModel, schema, mr);
    }

    private void AddObject(MetaModel metaModel, MetaSchema schema, MetadataRecord mr)
    {
        MetaObject metaObject = null;

        if (!schema.ObjectMap.TryGetValue(mr.TABLE_NAME, out metaObject))      
        {
            string auditVal = mr.IS_AUDITED?.Trim() ?? "";
            bool isAudited = string.IsNullOrEmpty(auditVal) || !(auditVal == "0" || string.Equals(auditVal, "false", StringComparison.OrdinalIgnoreCase) || string.Equals(auditVal, "no", StringComparison.OrdinalIgnoreCase));
            metaObject = new MetaObject(metaModel.Namespace, mr.TABLE_NAME, mr.TABLE_SCHEMA, mr.TABLE_LABEL, mr.NAV_MENU, mr.URI ?? "", isAudited);
            schema.Objects.Add( metaObject );
            schema.ObjectMap[mr.TABLE_NAME] = metaObject;
        }

        if (!metaModel.Objects.Any(obj => obj.Name == mr.TABLE_NAME))
        {
            metaModel.Objects.Add(metaObject);
        }

        // Populate NavMenus dictionary
        if (!string.IsNullOrEmpty(metaObject.NavMenu))
        {
            if (!metaModel.NavMenus.ContainsKey(metaObject.NavMenu))
            {
                metaModel.NavMenus[metaObject.NavMenu] = new List<MetaObject>();
            }
            
            if (!metaModel.NavMenus[metaObject.NavMenu].Any(obj => obj.Name == mr.TABLE_NAME))
            {
                metaModel.NavMenus[metaObject.NavMenu].Add(metaObject);
            }
        }
        metaObject.Model = metaModel;
        AddAttributes(metaObject, mr);
    }

    private void AddAttributes(MetaObject metaObject, MetadataRecord mr)
    {
        if (metaObject == null) throw new Exception( "metaObject is null");
        if (mr == null) throw new Exception( "metadata record (mr) is null");
        if (metaObject.Attributes == null) throw new Exception("metaObject.Attributes is null");
        if (mr.COLUMN_NAME == null) throw new Exception("metadata record (mr) COLUMN_NAME is null");
        
        if (!metaObject.Attributes.Any(attr => attr.Name == mr.COLUMN_NAME))
        {
            var attribute = new MetaAttribute
            {
                Name = mr.COLUMN_NAME,
                SqlDataType = mr.DATA_TYPE,
                MSSQLDataType = TypeMapping.PostgreSQLToMSSQLMap.GetValueOrDefault(mr.DATA_TYPE.ToLower().Trim(), mr.DATA_TYPE),
                Length = mr.CHARACTER_MAXIMUM_LENGTH.Trim(),
                DotNetType = TypeMapping.DataTypeMap.GetValueOrDefault(TypeMapping.GetBaseDataType(mr.DATA_TYPE), "object"),
                ConvertMethod = TypeMapping.ConvertMap.GetValueOrDefault(TypeMapping.GetBaseDataType(mr.DATA_TYPE), ""),
                InputType = TypeMapping.InputMap.GetValueOrDefault(mr.DATA_TYPE.ToLower().Trim(), "Text"),
                Label = mr.COLUMN_LABEL,
                RWK = mr.RWK,
				IsNullable =((mr.IS_NULLABLE.Trim() == "1" || mr.IS_NULLABLE.Trim().ToLower() == "yes") ? true : false),
                FkTable= mr.FK_TABLE.ToLower(),
                FkObject= Utils.ConvertToPascalCase(mr.FK_TABLE.ToLower()),
                FkVar= Utils.ConvertToPascalCase(mr.FK_TABLE.ToLower()).ToLower(),
                FkType=mr.FK_TYPE,
                TestDataSet=mr.TEST_DATA_SET
            };
            bool hasKey = TypeMapping.ConvertMap.ContainsKey(TypeMapping.GetBaseDataType(mr.DATA_TYPE));

            Console.WriteLine($"{metaObject.TableName} {attribute.Name} {attribute.SqlDataType} {attribute.FkTable} {attribute.FkObject} {attribute.FkVar} {attribute.FkType} {hasKey}");
            metaObject.Attributes.Add( attribute );
        }
    }
}
}
