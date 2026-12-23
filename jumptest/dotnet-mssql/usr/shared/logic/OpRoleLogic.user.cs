
using System;


namespace jumptest
{
   
    public interface IOpRoleUserLogic : IOpRoleLogic
    {
        // User-defined methods
    }

    public class OpRoleUserLogic : OpRoleLogic, IOpRoleUserLogic
    {
        public OpRoleUserLogic()
        {
           
        }
        
    }
}

